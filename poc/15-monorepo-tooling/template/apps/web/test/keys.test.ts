import { describe, expect, it } from 'vitest';
import { WorkflowSchema } from '@area/shared';
import { keyOf, tpl } from '../src/lib/keys';

describe('keys', () => {
  it('builds the published key of a step', () => expect(keyOf({ id: 3 })).toBe('node_3.message_id'));
  it('wraps a key in a template', () => expect(tpl('a.b')).toBe('{{ a.b }}'));
  it('reuses the shared schema', () => expect(WorkflowSchema.safeParse({}).success).toBe(false));
});
