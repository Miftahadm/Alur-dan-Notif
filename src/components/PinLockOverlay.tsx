import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { verifyUserPin } from '../storage/pin-security';
import type { SecurityPinRecord } from '../core/types';

interface PinLockOverlayProps {
  appName: string;
  pinRecord: SecurityPinRecord;
  onUnlock: () => void;
}

export const PinLockOverlay: React.FC<PinLockOverlayProps> = ({
  appName,
  pinRecord,
  onUnlock,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    setChecking(true);
    setError('');
    try {
      const ok = await verifyUserPin(pinInput.trim(), pinRecord.salt, pinRecord.pinHash);
      if (ok) {
        setPinInput('');
        onUnlock();
      } else {
        setError('PIN perangkat tidak cocok. Silakan coba lagi.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-lg border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-800 text-blue-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">{appName} Terkunci</h2>
            <p className="text-xs text-slate-400">Masukkan PIN keamanan lokal Anda</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="device-pin-unlock" className="block text-xs font-medium text-slate-300">
              PIN Perangkat
            </label>
            <input
              id="device-pin-unlock"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Masukkan PIN"
              className="mt-1.5 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm tracking-widest text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs text-red-400" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || pinInput.trim().length < 4}
            style={{ backgroundColor: 'var(--brand-accent)' }}
            className="w-full rounded-md px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {checking ? 'Memverifikasi...' : 'Buka Aplikasi'}
          </button>
        </form>
      </div>
    </div>
  );
};
