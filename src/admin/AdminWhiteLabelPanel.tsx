import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Lock, LogOut, Palette, RotateCcw, Shield, Upload } from 'lucide-react';
import type { SecurityPinRecord, WhiteLabelConfig } from '../core/types';
import { DEFAULT_WHITE_LABEL } from '../storage/indexeddb-engine';
import { generateSaltHex, hashUserPin } from '../storage/pin-security';

interface AdminWhiteLabelPanelProps {
  brand: WhiteLabelConfig;
  pinRecord: SecurityPinRecord | null;
  onUpdateBrand: (next: WhiteLabelConfig, changelogSummary: string) => Promise<void>;
  onSavePin: (pinRecord: SecurityPinRecord) => Promise<void>;
}

const ACCENT_PRESETS = [
  { label: 'Cobalt Operasional', hex: '#1D4ED8' },
  { label: 'Emerald Industri', hex: '#047857' },
  { label: 'Slate Grafit', hex: '#334155' },
  { label: 'Amber Energi', hex: '#B45309' },
  { label: 'Crimson Audit', hex: '#B91C1C' },
];

export const AdminWhiteLabelPanel: React.FC<AdminWhiteLabelPanelProps> = ({
  brand,
  pinRecord,
  onUpdateBrand,
  onSavePin,
}) => {
  const [adminMode, setAdminMode] = useState<'loading' | 'unclaimed' | 'claimed' | 'env'>('loading');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // White-label live form
  const [draft, setDraft] = useState<WhiteLabelConfig>(brand);
  const [savedNotice, setSavedNotice] = useState('');

  // Device PIN form
  const [newPin, setNewPin] = useState('');
  const [pinNotice, setPinNotice] = useState('');

  useEffect(() => {
    setDraft(brand);
  }, [brand]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { mode?: 'unclaimed' | 'claimed' | 'env' }) => {
        if (active) setAdminMode(data.mode || 'unclaimed');
      })
      .catch(() => {
        if (active) setAdminMode('unclaimed');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleBootstrapOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const endpoint = adminMode === 'unclaimed' ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string; mode?: 'claimed' };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Autentikasi admin gagal.');
        return;
      }
      setAdminToken(data.token);
      setPasscodeInput('');
      if (data.mode === 'claimed') setAdminMode('claimed');
    } catch {
      setAuthError('Tidak dapat menghubungi server verifikasi admin.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => undefined);
    }
    setAdminToken(null);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 350 * 1024) {
      setSavedNotice('Ukuran file logo maksimal 350 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const next = { ...draft, logoDataUrl: reader.result, updatedAt: new Date().toISOString() };
        setDraft(next);
        void onUpdateBrand(next, 'Logo white-label diperbarui melalui Panel Admin.');
        setSavedNotice('Logo baru diterapkan secara real-time.');
      }
    };
    reader.readAsDataURL(file);
  };

  const applyRealtimeChange = async (partial: Partial<WhiteLabelConfig>, summary: string) => {
    const next: WhiteLabelConfig = {
      ...draft,
      ...partial,
      updatedAt: new Date().toISOString(),
    };
    setDraft(next);
    await onUpdateBrand(next, summary);
    setSavedNotice('Perubahan UI/UX disimpan lokal & siap disinkronkan.');
  };

  const handleSaveDevicePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPin.trim();
    if (!/^\d{4,8}$/.test(trimmed)) {
      setPinNotice('PIN perangkat harus berupa 4 hingga 8 digit angka.');
      return;
    }
    const salt = generateSaltHex();
    const pinHash = await hashUserPin(trimmed, salt);
    await onSavePin({
      id: 'device_pin',
      pinHash,
      salt,
      enabled: true,
      updatedAt: new Date().toISOString(),
    });
    setNewPin('');
    setPinNotice('PIN keamanan perangkat aktif dan terenkripsi lokal (SHA-256).');
  };

  const handleTogglePin = async () => {
    if (!pinRecord) return;
    await onSavePin({
      ...pinRecord,
      enabled: !pinRecord.enabled,
      updatedAt: new Date().toISOString(),
    });
    setPinNotice(!pinRecord.enabled ? 'Kunci PIN diaktifkan.' : 'Kunci PIN dinonaktifkan.');
  };

  if (!adminToken) {
    return (
      <div className="mx-auto max-w-lg py-8">
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {adminMode === 'unclaimed'
                  ? 'Atur Passcode Panel Admin Awal'
                  : 'Panel Admin White-Label Terkontrol'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {adminMode === 'unclaimed'
                  ? 'Server belum memiliki passcode. Tentukan passcode admin Anda (misalnya 2011) untuk mengunci dan membuka studio kustomisasi.'
                  : 'Verifikasi passcode admin dilakukan di sisi server dengan hashing scrypt.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleBootstrapOrLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {adminMode === 'unclaimed' ? 'Passcode Admin Baru' : 'Masukkan Passcode Admin'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={adminMode === 'unclaimed' ? 'Minimal 4 karakter (contoh: 2011)' : 'Passcode admin'}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy || adminMode === 'loading' || passcodeInput.trim().length < 4}
              style={{ backgroundColor: 'var(--brand-accent)' }}
              className="w-full rounded-md px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {authBusy
                ? 'Memverifikasi di server...'
                : adminMode === 'unclaimed'
                  ? 'Klaim Passcode & Buka Panel Admin'
                  : 'Buka Panel Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Studio White-Label &amp; Keamanan Real-Time
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ubah identitas aplikasi, logo PDF resmi, tema warna, dan kunci PIN pengguna tanpa mengubah kode sumber.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void applyRealtimeChange(DEFAULT_WHITE_LABEL, 'Reset white-label ke pengaturan bawaan.')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Bawaan
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Kunci Panel
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Identitas & White-Labeling */}
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Palette className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Identitas Aplikasi &amp; Tema</span>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="wl-appname" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nama Aplikasi (Tampil di Header &amp; PDF)
              </label>
              <input
                id="wl-appname"
                type="text"
                value={draft.appName}
                onChange={(e) => void applyRealtimeChange({ appName: e.target.value }, `Nama aplikasi diubah ke ${e.target.value}`)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="wl-company" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nama Organisasi / Perusahaan
              </label>
              <input
                id="wl-company"
                type="text"
                value={draft.companyName}
                onChange={(e) => void applyRealtimeChange({ companyName: e.target.value }, `Nama perusahaan diubah ke ${e.target.value}`)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="wl-contact" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Kontak Support Resmi (Footer Laporan PDF)
              </label>
              <input
                id="wl-contact"
                type="text"
                value={draft.supportContact}
                onChange={(e) => void applyRealtimeChange({ supportContact: e.target.value }, 'Kontak support diperbarui.')}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Mode Tampilan UI
              </span>
              <div className="mt-2 inline-flex rounded-md border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => void applyRealtimeChange({ themeMode: 'light' }, 'Tema diubah ke Light Mode.')}
                  className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors ${
                    draft.themeMode === 'light'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  Terang (Light)
                </button>
                <button
                  type="button"
                  onClick={() => void applyRealtimeChange({ themeMode: 'dark' }, 'Tema diubah ke Dark Mode.')}
                  className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors ${
                    draft.themeMode === 'dark'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  Gelap (Dark)
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Warna Aksen Utama (Real-Time)
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => void applyRealtimeChange({ accentColor: preset.hex }, `Warna aksen diubah ke ${preset.label}.`)}
                    className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      draft.accentColor.toUpperCase() === preset.hex
                        ? 'border-slate-900 bg-slate-50 text-slate-900 dark:border-slate-200 dark:bg-slate-800 dark:text-white'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-xs" style={{ backgroundColor: preset.hex }} />
                    {preset.label}
                  </button>
                ))}
                <input
                  type="color"
                  aria-label="Pilih warna kustom"
                  value={draft.accentColor}
                  onChange={(e) => void applyRealtimeChange({ accentColor: e.target.value }, `Warna aksen kustom ${e.target.value} diterapkan.`)}
                  className="h-8 w-10 cursor-pointer rounded-md border border-slate-200 bg-transparent p-0.5 dark:border-slate-700"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Logo Aplikasi &amp; Kop PDF Resmi
              </span>
              <div className="mt-2 flex items-center gap-4">
                {draft.logoDataUrl ? (
                  <img
                    src={draft.logoDataUrl}
                    alt="Logo Kustom"
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-md border border-slate-200 object-contain p-1 dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-md border border-dashed border-slate-300 text-xs text-slate-400 dark:border-slate-700">
                    Default
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Unggah PNG / JPG</span>
                  <input type="file" accept="image/png,image/jpeg" onChange={handleLogoUpload} className="hidden" />
                </label>
                {draft.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => void applyRealtimeChange({ logoDataUrl: '' }, 'Logo kustom dihapus.')}
                    className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                  >
                    Hapus Logo
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Keamanan PIN & Distribusi APK */}
        <section className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Shield className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>PIN Keamanan Perangkat (User-Defined)</span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              PIN di-hash secara lokal dengan SHA-256 + salt acak untuk melindungi akses offline pada perangkat operasional.
            </p>

            <form onSubmit={handleSaveDevicePin} className="mt-4 flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[180px]">
                <label htmlFor="user-pin-set" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Atur / Perbarui PIN (4–8 Digit)
                </label>
                <input
                  id="user-pin-set"
                  type="password"
                  inputMode="numeric"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Contoh: 123456"
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                style={{ backgroundColor: 'var(--brand-accent)' }}
                className="rounded-md px-4 py-2 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
              >
                Simpan PIN
              </button>
            </form>

            {pinRecord && (
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Lock className="h-3.5 w-3.5" />
                  Status Kunci PIN: {pinRecord.enabled ? 'Aktif saat aplikasi dibuka' : 'Nonaktif'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleTogglePin()}
                  className="font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  {pinRecord.enabled ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </div>
            )}

            {pinNotice && <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">{pinNotice}</p>}
          </div>

          <div className="border-t border-slate-200 pt-6 dark:border-slate-800">
            <label htmlFor="wl-apk-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              URL Distribusi APK Android Kustom (Opsional)
            </label>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Menimpa tautan rilis GitHub Actions pada fitur Share APK.
            </p>
            <input
              id="wl-apk-url"
              type="url"
              value={draft.apkDownloadUrl}
              onChange={(e) => void applyRealtimeChange({ apkDownloadUrl: e.target.value }, 'URL distribusi APK diperbarui.')}
              placeholder="https://github.com/org/repo/releases/latest/download/app-release.apk"
              className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </section>
      </div>
    </div>
  );
};
