# Résultats PoC 13 — chiffrement des jetons au repos

Généré le 2026-12-02T00:02:01.621Z — Node v24.22.3, OpenSSL 4.1.1, PostgreSQL 18.7 (Debian 18.7-1.pgdg13+5) on x86_64-pc-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit

Versions : sodium-native@5.2.2, @noble/ciphers@2.4.0, pg@8.23.1

Tests node:test : **8 réussis, 0 échoués**

## Altération, échange de lignes, débit (jeton de 256 octets)

| Chiffrement | Aller-retour | Octets altérés détectés par zone | Échange entre lignes détecté | Surcoût (octets) | Chiffrement ops/s | Déchiffrement ops/s |
|---|---|---|---|---|---|---|
| aes-256-gcm (node:crypto) | oui | en-tête 3/3 ; nonce/IV 12/12 ; chiffré 256/256 ; tag 16/16 | oui (error:1C800064:Provider routines::bad decrypt) | 31 | 154 484 | 258 116 |
| xchacha20-poly1305 (sodium-native) | oui | en-tête 3/3 ; nonce/IV 24/24 ; chiffré 256/256 ; tag 16/16 | oui (could not verify data) | 43 | 282 882 | 438 874 |
| xchacha20-poly1305 (@noble/ciphers) | oui | en-tête 3/3 ; nonce/IV 24/24 ; chiffré 256/256 ; tag 16/16 | oui (invalid tag) | 43 | 62 867 | 71 931 |
| aes-256-cbc sans MAC (contrôle négatif) | oui | en-tête 3/3 ; nonce/IV 0/16 (16 corrompus en silence) ; chiffré 32/272 (240 corrompus en silence) | **non** (déchiffré : token-of-alice) | 35 | 143 975 | 292 869 |
| pgcrypto pgp_sym_encrypt (aes256) | oui | 134/135 (0 corrompus en silence, 1 acceptés sans effet) | **non** (ligne 2 → jeton de la ligne 1) | — | 4 265 (serveur) | 5 509 (serveur) ; 2 833 (aller-retour client) |

## pgcrypto : la clé fuit-elle ? (log_statement=all)

| Observation | Résultat |
|---|---|
| Lignes du journal serveur contenant la clé passée **en paramètre** | 206 |
| Lignes du journal serveur contenant la clé **en littéral** | 1 |
| Lignes du journal contenant le jeton en clair | 2 |
| Clé dans pg_stat_statements (paramètre / littéral) | false / false |

Extraits (clé et jeton tronqués) :

```
2026-12-02 00:01:49.271 UTC [298] DETAIL:  Parameters: $1 = 'ya29.Ih9kH…[69 car.]', $2 = 'PGKEY-PARA…[28 car.]', $3 = 'token-of-bob'
2026-12-02 00:01:49.287 UTC [298] LOG:  statement: SELECT pgp_sym_decrypt(pgp_sym_encrypt('x', 'PGKEY-LITE…[30 car.]'), 'PGKEY-LITE…[30 car.]')
```

pg_stat_statements (normalisé) :

```
SELECT count(pgp_sym_decrypt(CASE WHEN g > $4 THEN $1::bytea END, $2)) FROM generate_series($5, $3) g
SELECT pgp_sym_decrypt($1::bytea, $2) AS t
SELECT pgp_sym_decrypt(token_enc, $1) AS t FROM pgc_tokens WHERE id = $2
```

## Rotation de clé v1 → v2 (AES-256-GCM, 5000 lignes)

| Mesure | Valeur |
|---|---|
| Avant | [{"key_version":1,"n":5000}] |
| Après | [{"key_version":2,"n":5032}] |
| Lignes rechiffrées / lots | 5000 / 20 en 538 ms |
| Lectures concurrentes pendant la migration (échecs) | 2782 (0) |
| Insertions concurrentes en v2 | 32 |
| Ligne v1 lue avec un trousseau v2 seul, AVANT rotation | illisible : unknown key version 1 |
| Après rotation, trousseau v2 seul : lignes vérifiées (échecs) | 5032 (0) |

## Ce que révèle un pg_dump

| Table | Jetons retrouvés en clair dans le dump |
|---|---|
| jetons en clair (avant chiffrement) | 3/3 |
| jetons chiffrés | 0/3 — extrait : `0	\\x010001fbb77d8f3c6725407bc52061699511ee420e0ab5916ce2238c2868080d4980e56a3ac1dfa8c11c7…` |

## Run AREA complet (5 callbacks OAuth + 5 appels de hook) : grep des journaux

Nombre de lignes contenant un jeton émis (clair) ou une de ses enveloppes chiffrées (hex bytea / base64).

| Mode | Appels API OK | Journal appli : clair / hex / base64 | Journal PostgreSQL : clair / hex / base64 | Exemple de ligne trouvée (tronquée) |
|---|---|---|---|---|
| naive | 5/5 | 20 / 0 / 5 | 0 / 5 / 0 | {"t":"2026-12-02T00:01:52.740Z","msg":"provider issued token","path":"/token","access_token":"ya29.ZJjsfuj…"} |
| default | 5/5 | 0 / 0 / 0 | 0 / 5 / 0 | 2026-12-02 00:01:53.344 UTC [318] DETAIL:  Parameters: $1 = '\x0100029cce6d…', $2 = '1' |
| hardened | 5/5 | 0 / 0 / 0 | 0 / 0 / 0 | — |

Modes : `naive` = contrôle (l'appli journalise les objets bruts) ; `default` = journaux applicatifs expurgés, PostgreSQL par défaut avec log_statement=all ; `hardened` = idem + `ALTER ROLE area_app SET log_parameter_max_length = 0`. Journaux bruts : `results/logs/`.
