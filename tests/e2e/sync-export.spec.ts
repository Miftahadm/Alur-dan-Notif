import { test, expect } from '@playwright/test';

test.describe('Alur & Notif Offline-to-Online Sync & Official Export E2E', () => {
  test('creates workflow offline, queues sync mutation, and verifies export controls', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByText('Alur & Notif')).toBeVisible();

    // Simulate offline mode
    await context.setOffline(true);
    await page.getByRole('button', { name: /Buat Alur Baru/i }).click();
    await page.getByLabel(/Nama Alur Kerja/i).fill('Audit Stok Gudang Offline');
    await page.getByRole('button', { name: /Simpan Alur/i }).click();

    await expect(page.getByText('Audit Stok Gudang Offline')).toBeVisible();

    // Restore online mode and verify sync queue readiness
    await context.setOffline(false);
    await page.getByRole('button', { name: /Sinkronisasi & Offline/i }).click();
    await expect(page.getByText(/Antrean Sinkronisasi Lokal/i)).toBeVisible();

    // Verify PDF & Excel export buttons are reachable
    await page.getByRole('button', { name: /Eksekusi & Log/i }).click();
    await expect(page.getByRole('button', { name: /Ekspor PDF Resmi/i })).toBeEnabled();
    await expect(page.getByRole('button', { name: /Ekspor Excel/i })).toBeEnabled();
  });
});
