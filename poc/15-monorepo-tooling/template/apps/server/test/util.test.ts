import { describe, expect, it } from 'vitest';
import { summarize } from '../src/util.js';

describe('summarize', () => {
  it('counts enabled workflows', () => {
    const at = '2026-01-01T00:00:00.000Z';
    expect(summarize([{ id: 'a', name: 'a', enabled: true, createdAt: at }, { id: 'b', name: 'b', enabled: false, createdAt: at }]))
      .toEqual({ total: 2, enabled: 1 });
  });
});
