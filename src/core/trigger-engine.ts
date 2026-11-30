import type { WorkflowDefinition } from './types';

export interface TriggerEvaluationResult {
  matched: boolean;
  renderedMessage: string;
  reason: string;
}

export function renderTemplate(template: string, payload: Record<string, unknown>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_full, key: string) => {
    const parts = key.split('.');
    let current: unknown = payload;
    for (const part of parts) {
      if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
        current = (current as Record<string, unknown>)[part];
      } else {
        return `{{${key}}}`;
      }
    }
    return current === undefined || current === null ? '' : String(current);
  });
}

export function evaluateWorkflowTrigger(
  workflow: WorkflowDefinition,
  payload: Record<string, unknown>
): TriggerEvaluationResult {
  if (!workflow.enabled) {
    return {
      matched: false,
      renderedMessage: '',
      reason: 'Alur kerja sedang nonaktif.',
    };
  }

  const filterKey = workflow.triggerConfig.filterKey?.trim();
  const filterValue = workflow.triggerConfig.filterValue?.trim();

  if (filterKey && filterValue) {
    const actual = payload[filterKey];
    if (String(actual ?? '') !== filterValue) {
      return {
        matched: false,
        renderedMessage: '',
        reason: `Filter ${filterKey}=${filterValue} tidak cocok (diterima: ${String(actual ?? '-')}).`,
      };
    }
  }

  const renderedMessage = renderTemplate(workflow.actionConfig.messageTemplate, payload);
  return {
    matched: true,
    renderedMessage,
    reason: 'Kriteria pemicu terpenuhi.',
  };
}

export function parseCronIntervalMs(cronExpression: string): number {
  const normalized = cronExpression.trim();
  const parts = normalized.split(/\s+/);
  if (parts.length !== 5) return 60 * 60 * 1000;

  const [minuteField, hourField] = parts;
  if (minuteField.startsWith('*/')) {
    const mins = parseInt(minuteField.slice(2), 10);
    if (!Number.isNaN(mins) && mins > 0) return mins * 60 * 1000;
  }
  if (minuteField === '0' && hourField.startsWith('*/')) {
    const hrs = parseInt(hourField.slice(2), 10);
    if (!Number.isNaN(hrs) && hrs > 0) return hrs * 60 * 60 * 1000;
  }
  if (minuteField === '0' && hourField === '*') {
    return 60 * 60 * 1000;
  }
  return 15 * 60 * 1000;
}
