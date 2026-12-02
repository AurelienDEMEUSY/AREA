-- Schéma AREA réaliste + données (≈ 200 000 exécutions). Variables psql : token_key (hex 32 o), known_token.
-- Le chiffré des jetons est fabriqué avec pgcrypto pour le jeu de données uniquement : la clé n'est stockée
-- nulle part en base (l'application réelle chiffre en AES-256-GCM côté Node, cf. PoC 13).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE oauth_tokens (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  provider text NOT NULL,
  ciphertext bytea NOT NULL,
  key_version smallint NOT NULL DEFAULT 1,
  expires_at timestamptz,
  UNIQUE (user_id, provider)
);
CREATE TABLE workflows (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  name text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  nodes jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE executions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workflow_id bigint NOT NULL REFERENCES workflows ON DELETE CASCADE,
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  nodes jsonb NOT NULL,
  error text
);
CREATE INDEX executions_workflow_started_idx ON executions (workflow_id, started_at DESC);
-- Marqueurs hors produit pour mesurer la perte de données (PITR / RPO).
CREATE TABLE pitr_marker (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, label text NOT NULL, at timestamptz NOT NULL DEFAULT clock_timestamp());

INSERT INTO users (email, password_hash)
SELECT CASE g WHEN 1 THEN 'evaluator.control@area.test' ELSE 'user' || g || '@area.test' END,
       '$argon2id$v=19$m=65536,t=3,p=4$' || md5('salt' || g) || '$' || md5('hash' || g)
FROM generate_series(1, 1000) g;

INSERT INTO oauth_tokens (user_id, provider, ciphertext, expires_at)
SELECT u, p,
       encrypt(convert_to(CASE WHEN u = 1 AND p = 'google' THEN :'known_token' ELSE 'ya29.' || md5(u || p || random()) END, 'UTF8'),
               decode(:'token_key', 'hex'), 'aes'),
       now() + interval '1 hour'
FROM generate_series(1, 1000) u, unnest(ARRAY['google', 'github']) p;

INSERT INTO workflows (user_id, name, nodes)
SELECT 1 + (g - 1) / 5, 'AREA #' || g,
       jsonb_build_array(
         jsonb_build_object('id', 'n1', 'kind', 'trigger', 'service', 'github', 'event', 'issue_opened', 'params', jsonb_build_object('repo', 'org/repo-' || g)),
         jsonb_build_object('id', 'n2', 'kind', 'filter', 'expr', '{{n1.title}} contains "bug"'),
         jsonb_build_object('id', 'n3', 'kind', 'reaction', 'service', 'discord', 'action', 'post_message', 'params', jsonb_build_object('channel', 'c-' || g, 'text', 'New bug: {{n1.title}}')))
FROM generate_series(1, 5000) g;

INSERT INTO executions (workflow_id, user_id, status, started_at, finished_at, nodes, error)
SELECT w, 1 + (w - 1) / 5,
       CASE WHEN g % 10 = 0 THEN 'failed' ELSE 'succeeded' END,
       now() - make_interval(secs => g * 13),
       now() - make_interval(secs => g * 13) + make_interval(secs => 0.05 + random() * 2),
       jsonb_build_array(
         jsonb_build_object('node', 'n1', 'input', jsonb_build_object('delivery', md5(g::text)), 'output', jsonb_build_object('title', 'Bug report #' || g, 'author', 'dev' || (g % 97))),
         jsonb_build_object('node', 'n2', 'input', jsonb_build_object('title', 'Bug report #' || g), 'output', true),
         jsonb_build_object('node', 'n3', 'input', jsonb_build_object('text', 'New bug: Bug report #' || g), 'output', CASE WHEN g % 10 = 0 THEN NULL ELSE jsonb_build_object('message_id', md5('m' || g)) END)),
       CASE WHEN g % 10 = 0 THEN 'discord: 429 Too Many Requests' END
FROM generate_series(1, 200000) g, LATERAL (SELECT 1 + (g * 7919) % 5000 AS w) x;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO area_app;
VACUUM ANALYZE;
