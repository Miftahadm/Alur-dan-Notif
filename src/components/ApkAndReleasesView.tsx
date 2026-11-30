import React, { useEffect, useState } from 'react';
import { Check, Copy, GitBranch, Plus, Share2, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { VersionChangelogEntry, WhiteLabelConfig } from '../core/types';

interface ApkAndReleasesViewProps {
  brand: WhiteLabelConfig;
  changelog: VersionChangelogEntry[];
  onAddChangelogEntry: (version: string, summary: string) => Promise<void>;
}

interface ReleaseMetadata {
  source: string;
  version: string;
  publishedAt: string;
  apkUrl: string;
  releaseNotes: string;
}

export const ApkAndReleasesView: React.FC<ApkAndReleasesViewProps> = ({
  brand,
  changelog,
  onAddChangelogEntry,
}) => {
  const [release, setRelease] = useState<ReleaseMetadata>({
    source: 'local-manifest',
    version: '1.4.0',
    publishedAt: new Date().toISOString(),
    apkUrl: '',
    releaseNotes: '',
  });
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [versionInput, setVersionInput] = useState('1.4.1');
  const [summaryInput, setSummaryInput] = useState('');

  useEffect(() => {
    fetch('/api/releases/latest')
      .then((res) => res.json())
      .then((data: ReleaseMetadata) => setRelease(data))
      .catch(() => undefined);
  }, []);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareTargetUrl = brand.apkDownloadUrl.trim() || release.apkUrl || currentOrigin;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareTargetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareFeedback('Salin tautan secara manual dari kolom di atas.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${brand.appName} — Android APK & PWA`,
          text: `Instal ${brand.appName} (${brand.companyName}) versi ${release.version}`,
          url: shareTargetUrl,
        });
        setShareFeedback('Tautan APK berhasil dibagikan.');
      } catch {
        // User cancelled native share sheet
      }
    } else {
      await handleCopyLink();
      setShareFeedback('Tautan distribusi APK disalin ke clipboard.');
    }
  };

  const handleAddVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionInput.trim() || !summaryInput.trim()) return;
    await onAddChangelogEntry(versionInput.trim(), summaryInput.trim());
    setSummaryInput('');
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Distribusi Share APK, CI/CD &amp; Log Versi Otomatis
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Bagikan tautan instalasi APK Android hasil build GitHub Actions atau instal langsung sebagai PWA di perangkat tim lapangan.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Share APK Panel */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Share APK &amp; Pembaruan Inti</span>
          </div>

          <div className="mt-5 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            <div className="rounded-md border border-slate-200 bg-white p-3">
              <QRCodeSVG value={shareTargetUrl || 'https://alurnotif.local'} size={124} />
            </div>

            <div className="flex-1 space-y-3 min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Rilis Aktif: <strong className="font-mono text-slate-900 dark:text-slate-100">v{release.version}</strong> ·{' '}
                <span>{release.source === 'github-releases' ? 'GitHub Releases' : 'Manifes Lokal'}</span>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {release.releaseNotes}
              </p>

              <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                <span className="truncate flex-1">{shareTargetUrl}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="shrink-0 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  aria-label="Salin tautan APK"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  style={{ backgroundColor: 'var(--brand-accent)' }}
                  className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Bagikan APK / Tautan Instalasi
                </button>
              </div>
              {shareFeedback && <p className="text-xs text-emerald-700 dark:text-emerald-400">{shareFeedback}</p>}
            </div>
          </div>
        </section>

        {/* Version Changelog Manager */}
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <GitBranch className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Catatan Versi Otomatis (CHANGELOG)</span>
          </div>

          <form onSubmit={handleAddVersion} className="flex flex-wrap items-end gap-2.5">
            <div className="w-24">
              <label htmlFor="chg-ver" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Versi
              </label>
              <input
                id="chg-ver"
                type="text"
                value={versionInput}
                onChange={(e) => setVersionInput(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <label htmlFor="chg-sum" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Ringkasan Rilis
              </label>
              <input
                id="chg-sum"
                type="text"
                value={summaryInput}
                onChange={(e) => setSummaryInput(e.target.value)}
                placeholder="Catatan pembaruan rilis..."
                className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundColor: 'var(--brand-accent)' }}
              className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat
            </button>
          </form>

          <ul className="divide-y divide-slate-100 border-t border-slate-100 text-xs dark:divide-slate-800 dark:border-slate-800">
            {changelog.slice(0, 8).map((entry) => (
              <li key={entry.id} className="py-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    v{entry.version}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {entry.author} · {new Date(entry.createdAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{entry.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
