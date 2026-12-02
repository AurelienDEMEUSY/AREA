import pg from 'pg';
import type { PgBoss } from 'pg-boss';

export const URL_ = process.env.DATABASE_URL ?? 'postgresql://postgres:poc@127.0.0.1:42010/poc';
export type NodeRow = { workflowId: number; kind: string; config: { provider: string; trigger: { repo: string; events: string[] }; retries: number } };

export interface OrmCase {
  // true = gagné, false = perdu (doublon), null = l'API ne permet pas de le savoir
  dedup: Record<string, (key: string) => Promise<boolean | null>>;
  // Insère l'événement + pg-boss send() dans la MÊME transaction ORM ; lève si fail. Renvoie l'id du job.
  enqueue(boss: PgBoss, key: string, fail: boolean): Promise<string | null>;
  insertBatch(rows: NodeRow[]): Promise<void>;
  selectById(id: number): Promise<unknown>;
  jsonFilter(repo: string): Promise<number>;
  jsonApi: string;
  close(): Promise<void>;
}

export const QUEUE = 'poc-q';
export const boom = () => { throw new Error('boom'); };

// Capture du SQL réellement émis : tous les ORM testés passent par le même module `pg`.
export const captured: { on: boolean; list: { text: string; values?: unknown[] }[] } = { on: false, list: [] };
const orig = pg.Client.prototype.query;
(pg.Client.prototype as any).query = function (this: unknown, q: any, v?: any, ...rest: unknown[]) {
  if (captured.on) {
    const text = typeof q === 'string' ? q : q?.text;
    const values = Array.isArray(v) ? v : q?.values;
    if (text) captured.list.push({ text, values });
  }
  return (orig as any).call(this, q, v, ...rest);
};
