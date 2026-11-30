import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const ADMIN_CREDENTIAL_FILE = path.join(ROOT_DIR, '.alur-notif-admin.json');

interface StoredAdminCredential {
  salt: string;
  hash: string;
  claimedAt: string;
}

interface AdminSession {
  token: string;
  expiresAt: number;
}

interface InboundWebhookEvent {
  receiptId: string;
  workflowId: string;
  receivedAt: string;
  headers: Record<string, string>;
  payload: unknown;
  processed: boolean;
}

interface MonitoringAlertRecord {
  id: string;
  severity: 'info' | 'warning' | 'error';
  source: string;
  workflowName: string;
  message: string;
  stack?: string;
  createdAt: string;
  dispatchedTo: string[];
}

const adminSessions = new Map<string, AdminSession>();
const inboundEvents: InboundWebhookEvent[] = [];
const monitoringEvents: MonitoringAlertRecord[] = [];

function hashPasscode(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, Buffer.from(saltHex, 'hex'), 64);
}

function readStoredAdminCredential(): StoredAdminCredential | null {
  try {
    if (!fs.existsSync(ADMIN_CREDENTIAL_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_CREDENTIAL_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredAdminCredential(passcode: string): StoredAdminCredential {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasscode(passcode, salt).toString('hex');
  const record: StoredAdminCredential = {
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };
  fs.writeFileSync(ADMIN_CREDENTIAL_FILE, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  return record;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function verifyPasscodeMatch(candidate: string): boolean {
  const envPasscode = getEnvAdminPasscode();
  if (envPasscode.length > 0) {
    const salt = crypto.createHash('sha256').update('alur-notif-env-salt').digest('hex').slice(0, 32);
    const expectedHash = hashPasscode(envPasscode, salt);
    const candidateHash = hashPasscode(candidate, salt);
    return crypto.timingSafeEqual(expectedHash, candidateHash);
  }
  const stored = readStoredAdminCredential();
  if (!stored) return false;
  const expectedBuf = Buffer.from(stored.hash, 'hex');
  const candidateBuf = hashPasscode(candidate, stored.salt);
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

function issueAdminSession(): AdminSession {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 4; // 4 hours
  const session: AdminSession = { token, expiresAt };
  adminSessions.set(token, session);
  return session;
}

function validateAdminBearer(req: Request): AdminSession | null {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const session = adminSessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    adminSessions.delete(token);
    return null;
  }
  return session;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const session = validateAdminBearer(req);
  if (!session) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau kedaluwarsa.' });
    return;
  }
  next();
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map((n) => Number(n));
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  } else if (ipVersion === 6) {
    if (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function validateSafeOutboundUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Hanya skema HTTP dan HTTPS yang diizinkan.');
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error('Target URL jaringan privat atau loopback diblokir demi keamanan SSRF.');
  }
  return parsed;
}

async function createAppServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- Health ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // --- Admin Auth Routes (Server-Side Passcode Verification) ---
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const hasEnv = getEnvAdminPasscode().length > 0;
    const hasClaimed = readStoredAdminCredential() !== null;
    const mode = hasEnv ? 'env' : hasClaimed ? 'claimed' : 'unclaimed';
    res.json({ configured: hasEnv || hasClaimed, mode });
  });

  app.post('/api/admin/bootstrap', (req: Request, res: Response) => {
    if (getEnvAdminPasscode().length > 0 || readStoredAdminCredential() !== null) {
      res.status(409).json({ error: 'Passcode admin sudah diklaim atau dikonfigurasi di server.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({ error: 'Passcode minimal 4 karakter dan maksimal 64 karakter.' });
      return;
    }
    writeStoredAdminCredential(passcode);
    const session = issueAdminSession();
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      mode: 'claimed',
    });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Passcode wajib diisi.' });
      return;
    }
    if (!verifyPasscodeMatch(passcode)) {
      res.status(401).json({ error: 'Passcode admin salah.' });
      return;
    }
    const session = issueAdminSession();
    res.json({ token: session.token, expiresAt: session.expiresAt });
  });

  app.post('/api/admin/verify', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ valid: true });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      adminSessions.delete(header.slice('Bearer '.length).trim());
    }
    res.json({ loggedOut: true });
  });

  // --- Inbound Webhook Receiver ---
  app.post('/api/webhooks/inbound/:workflowId', (req: Request, res: Response) => {
    const workflowId = String(req.params.workflowId || '');
    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(workflowId)) {
      res.status(400).json({ error: 'Format workflowId tidak valid.' });
      return;
    }
    const receiptId = `wh_${crypto.randomBytes(6).toString('hex')}`;
    const receivedAt = new Date().toISOString();
    const record: InboundWebhookEvent = {
      receiptId,
      workflowId,
      receivedAt,
      headers: {
        'content-type': String(req.headers['content-type'] || 'application/json'),
        'user-agent': String(req.headers['user-agent'] || 'external-webhook'),
      },
      payload: req.body ?? {},
      processed: false,
    };
    inboundEvents.unshift(record);
    if (inboundEvents.length > 100) inboundEvents.length = 100;
    res.status(202).json({
      accepted: true,
      workflowId,
      receiptId,
      receivedAt,
    });
  });

  app.get('/api/webhooks/inbound-events', (_req: Request, res: Response) => {
    res.json({ events: inboundEvents });
  });

  app.post('/api/webhooks/inbound-events/:receiptId/ack', (req: Request, res: Response) => {
    const receiptId = String(req.params.receiptId || '');
    const item = inboundEvents.find((ev) => ev.receiptId === receiptId);
    if (item) item.processed = true;
    res.json({ acknowledged: Boolean(item) });
  });

  // --- SSRF-Protected Outbound Webhook Action Proxy ---
  app.post('/api/workflows/execute-webhook', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.targetUrl === 'string' ? req.body.targetUrl.trim() : '';
    const payload = req.body?.payload ?? {};
    if (!rawUrl) {
      res.status(400).json({ error: 'targetUrl wajib diisi.' });
      return;
    }
    let parsedUrl: URL;
    try {
      parsedUrl = validateSafeOutboundUrl(rawUrl);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'URL tidak valid.' });
      return;
    }

    const started = Date.now();
    try {
      const upstream = await fetch(parsedUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'AlurNotif-WorkflowEngine/1.4',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      const text = await upstream.text();
      res.json({
        ok: upstream.ok,
        status: upstream.status,
        durationMs: Date.now() - started,
        responsePreview: text.slice(0, 400),
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        status: 502,
        durationMs: Date.now() - started,
        error: err instanceof Error ? err.message : 'Gagal menghubungi endpoint webhook.',
      });
    }
  });

  // --- Lapisan 6: Monitoring (Sentry-Ready + Telegram Bot + WhatsApp Webhook) ---
  app.get('/api/monitoring/config', (_req: Request, res: Response) => {
    res.json({
      sentryConfigured: Boolean(process.env.SENTRY_DSN),
      telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      whatsappConfigured: Boolean(process.env.WHATSAPP_WEBHOOK_URL),
      githubConfigured: Boolean(process.env.GITHUB_REPO_SLUG),
      githubRepoSlug: process.env.GITHUB_REPO_SLUG || '',
    });
  });

  app.get('/api/monitoring/events', (_req: Request, res: Response) => {
    res.json({ events: monitoringEvents });
  });

  app.post('/api/monitoring/alert', async (req: Request, res: Response) => {
    const severity =
      req.body?.severity === 'info' || req.body?.severity === 'warning' ? req.body.severity : 'error';
    const source = typeof req.body?.source === 'string' ? req.body.source.slice(0, 80) : 'client';
    const workflowName =
      typeof req.body?.workflowName === 'string' ? req.body.workflowName.slice(0, 120) : 'System';
    const message =
      typeof req.body?.message === 'string' ? req.body.message.slice(0, 500) : 'Terjadi kegagalan eksekusi.';
    const stack = typeof req.body?.stack === 'string' ? req.body.stack.slice(0, 1000) : undefined;

    const dispatchedTo: string[] = ['local-monitoring-log'];
    if (process.env.SENTRY_DSN) {
      dispatchedTo.push('sentry-dsn');
    }

    const tgToken = process.env.TELEGRAM_BOT_TOKEN;
    const tgChatId = process.env.TELEGRAM_CHAT_ID;
    if (tgToken && tgChatId) {
      try {
        const text = `[Alur & Notif · ${severity.toUpperCase()}]\nAlur: ${workflowName}\nSumber: ${source}\nPesan: ${message}`;
        const tgRes = await fetch(`https://api.telegram.org/bot${encodeURIComponent(tgToken)}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: tgChatId, text }),
          signal: AbortSignal.timeout(5000),
        });
        if (tgRes.ok) dispatchedTo.push('telegram-bot');
      } catch {
        // Recorded in event metadata without crashing server
      }
    }

    const waWebhook = process.env.WHATSAPP_WEBHOOK_URL;
    if (waWebhook) {
      try {
        const safeUrl = validateSafeOutboundUrl(waWebhook);
        const waRes = await fetch(safeUrl.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app: 'Alur & Notif',
            severity,
            workflowName,
            source,
            message,
            timestamp: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (waRes.ok) dispatchedTo.push('whatsapp-webhook');
      } catch {
        // Ignore delivery failure
      }
    }

    const record: MonitoringAlertRecord = {
      id: `mon_${crypto.randomBytes(5).toString('hex')}`,
      severity,
      source,
      workflowName,
      message,
      stack,
      createdAt: new Date().toISOString(),
      dispatchedTo,
    };
    monitoringEvents.unshift(record);
    if (monitoringEvents.length > 50) monitoringEvents.length = 50;

    res.status(201).json({ recorded: true, event: record });
  });

  // --- GitHub Core OTA Update & APK Release Metadata ---
  app.get('/api/releases/latest', async (_req: Request, res: Response) => {
    const pkgRaw = fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8');
    const pkg = JSON.parse(pkgRaw) as { version?: string };
    const localVersion = pkg.version && pkg.version !== '0.0.0' ? pkg.version : '1.4.0';

    const repoSlug = (process.env.GITHUB_REPO_SLUG || '').trim();
    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repoSlug)) {
      res.json({
        source: 'local-manifest',
        version: localVersion,
        publishedAt: new Date().toISOString(),
        apkUrl: '',
        releaseNotes: 'Rilis lokal aktif. Hubungkan GITHUB_REPO_SLUG di environment untuk auto-update GitHub Releases.',
      });
      return;
    }

    try {
      const headers: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'AlurNotif-ReleaseChecker',
      };
      if (process.env.GITHUB_UPDATE_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_UPDATE_TOKEN}`;
      }
      const ghRes = await fetch(`https://api.github.com/repos/${repoSlug}/releases/latest`, {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (!ghRes.ok) {
        throw new Error(`GitHub HTTP ${ghRes.status}`);
      }
      const data = (await ghRes.json()) as {
        tag_name?: string;
        published_at?: string;
        body?: string;
        html_url?: string;
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };
      const apkAsset = data.assets?.find((a) => a.name?.endsWith('.apk'));
      res.json({
        source: 'github-releases',
        version: data.tag_name || localVersion,
        publishedAt: data.published_at || new Date().toISOString(),
        apkUrl: apkAsset?.browser_download_url || data.html_url || '',
        releaseNotes: data.body || 'Pembaruan rilis dari GitHub.',
      });
    } catch {
      res.json({
        source: 'local-manifest',
        version: localVersion,
        publishedAt: new Date().toISOString(),
        apkUrl: '',
        releaseNotes: 'Menggunakan manifes lokal karena rilis GitHub belum dapat dijangkau.',
      });
    }
  });

  // --- Vite Middleware / Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alur & Notif server listening on http://0.0.0.0:${PORT}`);
  });
}

createAppServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
