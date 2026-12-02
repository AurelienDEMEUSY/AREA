ALTER TABLE "hook_events" ADD "processed_at" TIMESTAMP WITH TIME ZONE;
CREATE INDEX "nodes_workflow_id_idx" ON "nodes"  ("workflow_id") ;