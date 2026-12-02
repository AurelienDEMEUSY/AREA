-- AlterTable
ALTER TABLE "hook_events" ADD COLUMN     "processed_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "nodes_workflow_id_idx" ON "nodes"("workflow_id");

