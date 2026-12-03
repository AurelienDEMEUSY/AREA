import { pgTable, serial, text, integer, jsonb, timestamp } from 'drizzle-orm-rc/pg-core';

export const hookEvents = pgTable('hook_events', {
  id: serial('id').primaryKey(),
  dedupKey: text('dedup_key').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const nodes = pgTable('nodes', {
  id: serial('id').primaryKey(),
  workflowId: integer('workflow_id').notNull(),
  kind: text('kind').notNull(),
  config: jsonb('config').$type<NodeConfig>().notNull(),
});

export type NodeConfig = { provider: string; trigger: { repo: string; events: string[] }; retries: number };
