ALTER TABLE "public"."hook_events" ADD COLUMN "processed_at" timestamptz(6);
CREATE INDEX "nodes_workflow_id_idx" ON "public"."nodes" ("workflow_id");