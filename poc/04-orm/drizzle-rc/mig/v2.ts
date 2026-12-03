import { pgTable, serial, text, integer, jsonb, timestamp, index } from 'drizzle-orm/pg-core';

// v2 : + hook_events.processed_at (nullable) ; + index sur nodes.workflow_id
export const hookEvents = pgTable('hook_events', {
  id: serial('id').primaryKey(),
  dedupKey: text('dedup_key').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
});
export const nodes = pgTable('nodes', {
  id: serial('id').primaryKey(),
  workflowId: integer('workflow_id').notNull(),
  kind: text('kind').notNull(),
  config: jsonb('config').notNull(),
}, (t) => [index('nodes_workflow_id_idx').on(t.workflowId)]);
