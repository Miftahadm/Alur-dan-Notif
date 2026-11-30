import { describe, expect, it } from 'vitest';
import { evaluateWorkflowTrigger, parseCronIntervalMs } from '../src/core/trigger-engine';
import type { WorkflowDefinition } from '../src/core/types';

const sampleWorkflow: WorkflowDefinition = {
  id: 'wf-test-1',
  name: 'Notifikasi Pembayaran Masuk',
  description: 'Kirim alert saat webhook pembayaran diterima',
  enabled: true,
  triggerType: 'webhook',
  triggerConfig: {
    endpointPath: '/api/webhooks/inbound/wf-test-1',
    filterKey: 'event',
    filterValue: 'payment.settled',
  },
  actionType: 'telegram_alert',
  actionConfig: {
    targetUrl: 'https://api.telegram.org',
    messageTemplate: 'Pembayaran {{invoice_id}} berhasil diterima.',
  },
  runCount: 0,
  lastRunAt: null,
  lastStatus: 'idle',
  updatedAt: '2026-11-30T10:00:00.000Z',
  revision: 1,
};

describe('Trigger Engine (Lapisan 2 Unit Tests)', () => {
  it('matches webhook payload when filterKey and filterValue match', () => {
    const result = evaluateWorkflowTrigger(sampleWorkflow, {
      event: 'payment.settled',
      invoice_id: 'INV-8821',
    });
    expect(result.matched).toBe(true);
    expect(result.renderedMessage).toContain('INV-8821');
  });

  it('rejects webhook payload when filterValue does not match', () => {
    const result = evaluateWorkflowTrigger(sampleWorkflow, {
      event: 'payment.pending',
      invoice_id: 'INV-8822',
    });
    expect(result.matched).toBe(false);
  });

  it('parses standard cron intervals cleanly', () => {
    expect(parseCronIntervalMs('*/5 * * * *')).toBe(5 * 60 * 1000);
    expect(parseCronIntervalMs('0 * * * *')).toBe(60 * 60 * 1000);
  });
});
