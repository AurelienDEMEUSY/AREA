alter table "hook_events" add "processed_at" timestamptz null;

create index "nodes_workflow_id_idx" on "nodes" ("workflow_id");
