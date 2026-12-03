ALTER TABLE "hook_events" ADD COLUMN "processed_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "nodes_workflow_id_idx" ON "nodes" ("workflow_id");