# PoC 13 — Chiffrement des jetons OAuth au repos (SEC-CRYPTO)

## Question

Les jetons OAuth2 délégués (stockés pour que les hooks tournent sans client ouvert) doivent être chiffrés au repos avec un **chiffrement authentifié**, avec une clé **hors du code, du dépôt et de la base**, une **rotation** documentée, la **détection d'un octet altéré**, et **aucun jeton (en clair ou chiffré) dans les journaux** d'un run complet. Quel mécanisme retenir, et quels pièges observe-t-on réellement ?

## Candidats et versions exactes

| Candidat | Version | Date de publication | Remarque |
|---|---|---|---|
| AES-256-GCM via `node:crypto` | Node v24.22.3, OpenSSL 4.1.1 | — | nonce aléatoire 96 bits, tag 128 bits |
| XChaCha20-Poly1305 via `sodium-native` | 5.2.2 | 2026-11-18 | binaire natif libsodium, nonce 192 bits |
| XChaCha20-Poly1305 via `@noble/ciphers` | 2.4.0 | 2026-08-27 | JavaScript pur, audité |
| pgcrypto `pgp_sym_encrypt(..., 'cipher-algo=aes256')` | PostgreSQL 18.7 (image `postgres:18`, sha256:64c8b0d3…, 2026-11-24) | — | lancé avec `log_statement=all` + `pg_stat_statements` |
| AES-256-CBC **sans MAC** (contrôle négatif) | `node:crypto` | — | doit échouer aux tests d'intégrité |
| client `pg` | 8.23.1 | 2026-09-30 | |

## Méthode

**Enveloppe commune** (`src/envelope.mjs`) pour les chiffrements côté application :
`[format=1][key_version u16][nonce][chiffré‖tag]`, stockée en `bytea`. L'AAD vaut `"area:oauth_token:<id de ligne>"` concaténé à l'en-tête : le chiffré est lié à **sa ligne** et à **sa version de clé**.
Le trousseau est lu **uniquement depuis l'environnement** : `AREA_TOKEN_KEYS="1:<base64 32 o>,2:<base64 32 o>"` et `AREA_TOKEN_KEY_CURRENT=2` (`keyringFromEnv`). Toutes les clés des expériences sont générées en mémoire (`crypto.randomBytes`) : aucune n'est écrite sur disque ni en base.

Expériences :

1. **Aller-retour** (1 à 4 096 octets, UTF-8).
2. **Altération exhaustive** : chaque octet de l'enveloppe est inversé (`^= 0x01`) un par un, puis on tente de déchiffrer. Les résultats sont classés par zone (en-tête, nonce/IV, chiffré, tag) : « détecté » (exception), « corrompu en silence » (déchiffrement réussi, texte différent) ou « accepté sans effet ».
3. **Échange de lignes** : le chiffré de la ligne 1 est recopié dans la ligne 2 puis déchiffré comme ligne 2.
4. **pgcrypto** : mêmes tests côté SQL (135 requêtes d'altération), puis recherche de la clé dans `docker logs` (journal serveur) et dans `pg_stat_statements`, avec la clé passée **en paramètre** (`$2`) et **en littéral**.
5. **Rotation v1 → v2** sur 5 000 lignes (`src/rotate.mjs`) : lots de 250 lignes, `FOR UPDATE SKIP LOCKED`, pendant qu'un lecteur concurrent (le worker de hooks) déchiffre des lignes au hasard et qu'un écrivain insère de nouveaux jetons en v2.
6. **pg_dump** d'une table de jetons en clair puis d'une table chiffrée.
7. **Run AREA complet** : un fournisseur OAuth et une API tierce sont simulés en HTTP local (port 46031). L'application exécute 5 callbacks OAuth (échange du code, chiffrement, `INSERT`), puis le worker de hooks fait 5 lectures avec déchiffrement et appelle l'API avec `Authorization: Bearer`. On fait ensuite un grep du journal applicatif et du journal PostgreSQL (borné par des marqueurs) à la recherche de chaque jeton émis, en clair, en hex `bytea` et en base64. Trois modes :
   - `naive` : **contrôle**, l'application journalise les objets bruts. Il prouve que le grep sait trouver un jeton.
   - `default` : journaux applicatifs expurgés (clés `token|authorization|secret|password|enc`), PostgreSQL par défaut.
   - `hardened` : comme `default`, plus `ALTER ROLE area_app SET log_parameter_max_length = 0`.
8. **Débit** : jeton de 256 octets, 1 s de mesure pour le chiffrement et autant pour le déchiffrement, enveloppe comprise.

## Résultats (exécution réelle du 2026-12-02, `results/RESULTS.md`)

| Chiffrement | Octets altérés détectés | Échange entre lignes détecté | Chiffr. ops/s | Déchiffr. ops/s |
|---|---|---|---|---|
| **AES-256-GCM (node:crypto)** | **287/287** (en-tête 3, nonce 12, chiffré 256, tag 16) | **oui** | 154 484 | 258 116 |
| XChaCha20-Poly1305 (sodium-native) | 299/299 | oui | 282 882 | 438 874 |
| XChaCha20-Poly1305 (@noble/ciphers) | 299/299 | oui | 62 867 | 71 931 |
| AES-256-CBC sans MAC (contrôle) | 35/291 : IV 0/16, chiffré 32/272, **256 corruptions silencieuses** | **non** | 143 975 | 292 869 |
| pgcrypto pgp_sym_encrypt | 134/135 (1 octet accepté sans effet, 0 corruption silencieuse) | **non** (pas d'AAD) | 4 265 (serveur) | 5 509 (serveur), 2 833 (aller-retour client) |

pgcrypto avec `log_statement=all` :

| Observation | Résultat |
|---|---|
| Lignes du journal serveur contenant la **clé passée en paramètre** | **206** (`DETAIL: Parameters: $1 = 'ya29…', $2 = 'PGKEY-PARA…'`) |
| Lignes contenant la clé passée en littéral | 1 (`LOG: statement: SELECT pgp_sym_decrypt(pgp_sym_encrypt('x', 'PGKEY-LITE…'), …)`) |
| Lignes contenant le **jeton en clair** | 2 |
| Clé dans `pg_stat_statements` | non : les requêtes sont normalisées (`$1`, `$2`) |

Rotation (5 000 lignes) : 5 000 lignes rechiffrées en 20 lots (538 ms). Pendant la migration, 2 782 lectures concurrentes ont eu lieu, **0 échec**, et 32 jetons ont été insérés en v2. Après la rotation, un trousseau ne contenant que v2 déchiffre les 5 032 lignes sans échec. Si v1 est retirée **avant** la rotation, une ligne v1 est `illisible : unknown key version 1`.

pg_dump : table en clair, **3/3 jetons lisibles** ; table chiffrée, **0/3** (extrait : `\x010001fbb77d…`).

Run complet (5 callbacks + 5 hooks, 5/5 appels API acceptés dans chaque mode) :

| Mode | Journal appli (clair / hex / base64) | Journal PostgreSQL (clair / hex / base64) |
|---|---|---|
| naive (contrôle) | 20 / 0 / 5 | 0 / 5 / 0 |
| default | **0 / 0 / 0** | 0 / **5** / 0 (`DETAIL: Parameters: $1 = '\x0100029cce6d…'`) |
| hardened | **0 / 0 / 0** | **0 / 0 / 0** |

Tests `node:test` : 8 réussis, 0 échoué (6 sans base, 2 avec PostgreSQL). `run.sh` complet : environ 2 min 45 s.

## Verdict

**AES-256-GCM via `node:crypto`**, avec l'enveloppe versionnée et l'AAD `(id de ligne, en-tête)`. Pas de dépendance, conforme à « authenticated cipher », 100 % des octets altérés détectés et l'échange entre lignes refusé. Le débit dépasse 150 000 chiffrements/s, ce qui laisse une marge énorme. Le nonce aléatoire de 96 bits est sûr tant qu'une même clé chiffre moins d'environ 2³² messages, ce qui n'arrivera jamais pour des jetons OAuth, et la rotation remet de toute façon le compteur à zéro.

- XChaCha20-Poly1305 via `sodium-native` est aussi solide et plus rapide, mais ajoute un binaire natif à la chaîne de build. `@noble/ciphers` est un repli en JS pur, environ 3 fois plus lent que GCM natif, qui reste largement suffisant.
- **pgcrypto est rejeté** : avec `log_statement=all`, la clé et le jeton en clair finissent dans le journal du serveur, même avec des requêtes paramétrées. La clé transite par la base, ce qui viole « clé hors de la base ». Il n'y a pas de liaison à la ligne (échange non détecté), et le débit est ~50 fois plus faible (S2K itéré).
- **AES-CBC sans MAC** : 256 octets sur 291 sont altérés en silence, ce qui confirme qu'il faut un chiffrement authentifié.
- **À retenir pour SEC-CRYPTO** : chiffrer côté application ne suffit pas. Le mode `default` montre que PostgreSQL journalise l'enveloppe chiffrée dans les paramètres. Il faut `log_parameter_max_length = 0` sur le rôle applicatif (ou ne pas activer `log_statement=all` en production), en plus d'un logger qui expurge.

## Provisionnement de la clé et rotation (à documenter dans le projet)

- Génération : `openssl rand -base64 32`, injectée par variable d'environnement (secret Docker/Compose, fichier `.env` **hors dépôt** et listé dans `.gitignore`, ou gestionnaire de secrets). Jamais dans le code, le dépôt ni la base.
- Rotation : (1) ajouter `v2` au trousseau et la rendre courante (`AREA_TOKEN_KEY_CURRENT=2`), les nouvelles écritures passent en v2 ; (2) lancer `node src/rotate.mjs` (rechiffre par lots, idempotent, plusieurs instances possibles grâce à `SKIP LOCKED`) ; (3) vérifier `SELECT key_version, count(*) … GROUP BY 1` ; (4) retirer v1 seulement à ce moment-là. Une donnée encore chiffrée en v1 au moment du retrait de v1 devient illisible (observé), et l'utilisateur doit refaire l'autorisation OAuth.

## Limites

- Un attaquant qui obtient **à la fois** la base et l'environnement du serveur (clé) déchiffre tout. Le chiffrement au repos ne protège que contre un vol de dump ou de sauvegarde seul.
- Les jetons sont en clair dans la mémoire du processus pendant l'appel API. Les journaux de l'API tierce et les traces HTTP éventuelles (proxy, APM) ne sont pas couverts.
- Le grep cherche les jetons émis pendant le run et leurs enveloppes exactes (hex et base64). Une autre forme d'encodage (URL-encodé, tronqué) ne serait pas détectée.
- L'AAD lie le chiffré à l'id de ligne : une ligne recréée avec un nouvel id doit être rechiffrée. Une copie de la base vers une autre base aux mêmes ids reste déchiffrable avec la même clé.
- `log_parameter_max_length` ne masque pas les valeurs écrites en littéral dans le SQL. Les requêtes doivent rester paramétrées.
- Débits mesurés sur une seule machine (16 CPU), avec PostgreSQL dans Docker en local.

## Fiche de preuve (format area-security_evidence)

- **Revendication** : un dump de la base ne révèle aucun jeton, un octet altéré est refusé, et aucun jeton n'apparaît dans les journaux d'un run complet.
- **Scénario** : l'attaquant obtient un `pg_dump` (ou une sauvegarde) ; ou il a un accès en écriture à la table et modifie un octet ou recopie le chiffré d'un autre utilisateur dans sa ligne ; ou il lit les journaux.
- **Reproduction** : `./run.sh`.
- **Preuve observée** : `results/RESULTS.md` (tableaux ci-dessus), `results/logs/fullrun-*.log` (journaux bruts du run complet ; ceux du mode `naive` contiennent volontairement des jetons factices).
- **Protection** : `src/envelope.mjs` (AES-256-GCM + AAD + version de clé), `keyringFromEnv`, `src/rotate.mjs`, logger qui expurge, `ALTER ROLE … SET log_parameter_max_length = 0`.
- **Vérification** : pour le contrôle CBC et le mode `naive`, l'attaque ou la fuite est observée. Avec GCM et le mode `hardened`, elle est bloquée : 0 octet accepté, 0 ligne trouvée par le grep.
- **Limites** : voir ci-dessus.

## Reproduction

```bash
cd poc/13-token-encryption
./run.sh     # npm ci, conteneur poc-13-pg (port 46030, supprimé à la fin), tests, expériences, rapport
cat results/RESULTS.md
```
