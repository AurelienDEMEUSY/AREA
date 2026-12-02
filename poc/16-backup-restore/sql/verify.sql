-- Empreinte des données produit : nombre de lignes + md5 ordonné de chaque ligne, et déchiffrement du jeton connu.
-- Variables psql : token_key, known_token. Sortie : une ligne JSON.
SELECT json_build_object(
  'users',        (SELECT json_build_object('n', count(*), 'md5', md5(string_agg(md5(t::text), '' ORDER BY id))) FROM users t),
  'oauth_tokens', (SELECT json_build_object('n', count(*), 'md5', md5(string_agg(md5(t::text), '' ORDER BY id))) FROM oauth_tokens t),
  'workflows',    (SELECT json_build_object('n', count(*), 'md5', md5(string_agg(md5(t::text), '' ORDER BY id))) FROM workflows t),
  'executions',   (SELECT json_build_object('n', count(*), 'md5', md5(string_agg(md5(t::text), '' ORDER BY id))) FROM executions t),
  'pgboss_job',   (SELECT json_build_object('n', count(*), 'md5', md5(string_agg(md5(t::text), '' ORDER BY id))) FROM pgboss.job t),
  'pgboss_schedule', (SELECT json_build_object('n', count(*), 'md5', md5(string_agg(md5(t::text), '' ORDER BY t::text))) FROM pgboss.schedule t),
  'known_token_decrypts', (SELECT convert_from(decrypt(ciphertext, decode(:'token_key', 'hex'), 'aes'), 'UTF8') = :'known_token'
                           FROM oauth_tokens WHERE user_id = 1 AND provider = 'google')
);
