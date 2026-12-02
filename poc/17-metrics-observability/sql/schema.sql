-- Magasin UNIQUE des exécutions + immuabilité des runs terminés + rôles.
CREATE ROLE area_app LOGIN PASSWORD 'poc-app';          -- l'application (n'est PAS propriétaire des tables)
CREATE ROLE area_metrics LOGIN PASSWORD 'poc-metrics';  -- sql_exporter : lecture seule
CREATE ROLE area_append_only LOGIN PASSWORD 'poc-ao';   -- variante « REVOKE UPDATE » : INSERT seulement

CREATE TABLE users (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text UNIQUE NOT NULL);
CREATE TABLE areas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users,
  name text NOT NULL
);
CREATE TABLE executions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  area_id bigint NOT NULL REFERENCES areas,
  user_id bigint NOT NULL REFERENCES users,
  status text NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  duration_s double precision GENERATED ALWAYS AS (extract(epoch FROM finished_at - started_at)) STORED,
  nodes jsonb NOT NULL DEFAULT '[]',   -- nœuds exécutés avec entrées/sorties
  error text,
  CHECK ((status = 'running') = (finished_at IS NULL))
);
CREATE INDEX executions_area_started_idx ON executions (area_id, started_at DESC);  -- historique par AREA (vue web)

-- Un run terminé n'est plus jamais réécrit ni supprimé, quel que soit le rôle (propriétaire compris).
CREATE FUNCTION executions_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'executions: TRUNCATE interdit (historique immuable)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.status <> 'running' THEN
    RAISE EXCEPTION 'executions: run % terminé (%), réécriture interdite', OLD.id, OLD.status USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER executions_immutable BEFORE UPDATE OR DELETE ON executions FOR EACH ROW EXECUTE FUNCTION executions_guard();
CREATE TRIGGER executions_no_truncate BEFORE TRUNCATE ON executions FOR EACH STATEMENT EXECUTE FUNCTION executions_guard();

GRANT SELECT ON users, areas TO area_app, area_metrics;
GRANT SELECT, INSERT ON executions TO area_app;
GRANT UPDATE (status, finished_at, nodes, error) ON executions TO area_app;  -- pas de DELETE, pas de TRUNCATE
GRANT SELECT ON executions TO area_metrics;
GRANT SELECT, INSERT ON executions TO area_append_only;

-- Historique : 200 000 runs terminés sur 30 jours, 500 AREA ; l'AREA 42 échoue le plus (70 %), les autres 8 %.
INSERT INTO users (email) SELECT 'user' || g || '@area.test' FROM generate_series(1, 100) g;
INSERT INTO areas (user_id, name) SELECT 1 + (g - 1) / 5, 'AREA #' || g FROM generate_series(1, 500) g;
INSERT INTO executions (area_id, user_id, status, started_at, finished_at, nodes, error)
SELECT a, 1 + (a - 1) / 5, CASE WHEN f THEN 'failed' ELSE 'succeeded' END, st, st + make_interval(secs => 0.02 + 3 * random() ^ 3),
       jsonb_build_array(jsonb_build_object('node', 'trigger', 'input', jsonb_build_object('event', g), 'output', jsonb_build_object('title', 'Issue #' || g)),
                         jsonb_build_object('node', 'reaction', 'input', jsonb_build_object('text', 'Issue #' || g), 'output', CASE WHEN f THEN NULL ELSE jsonb_build_object('ok', true) END)),
       CASE WHEN f THEN 'reaction: HTTP 500' END
FROM generate_series(1, 200000) g,
     LATERAL (SELECT 1 + (g * 7919) % 500 AS a, now() - interval '30 days' + make_interval(secs => g * 12.96) - interval '1 hour' AS st) x,
     LATERAL (SELECT random() < CASE WHEN a = 42 THEN 0.7 ELSE 0.08 END AS f) y;
VACUUM ANALYZE;
