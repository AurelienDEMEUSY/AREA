import type { Workflow } from '@area/shared';

export function summarize(workflows: Workflow[]): { total: number; enabled: number } {
  return { total: workflows.length, enabled: workflows.filter((w) => w.enabled).length };
}
