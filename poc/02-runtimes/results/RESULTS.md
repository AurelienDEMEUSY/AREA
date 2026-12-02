# Résultats PoC 02 — 2026-12-02 01:13

Charge : oha 1.17.0, GET /about.json (~23 Ko), 50 connexions, 1s de chauffe puis 1×3s (médiane). Serveur sur CPU 2-3, oha sur CPU 8-11. 16 CPU, Docker 29.10.1.

| Runtime | Version | App | Démarre | req/s | p50 ms | p99 ms | RSS repos Mo | RSS pic Mo | Démarrage s |
|---|---|---|---|---|---|---|---|---|---|
| node22 | v22.23.5 | hono | oui | 12122 | 3.59 | 11.29 | 67.3 | 101.8 | 0.67 |
| node22 | v22.23.5 | nest | oui | 1261 | 29.27 | 129.65 | 102.5 | 141.1 | 4.86 |
| node24 | v24.23.0 | hono | oui | 19532 | 2.42 | 5.11 | 67.0 | 117.6 | 1.01 |
| node24 | v24.23.0 | nest | oui | 8791 | 5.07 | 13.19 | 98.7 | 142.5 | 1.26 |
| node26 | v26.14.0 | hono | oui | 27987 | 1.44 | 5.14 | 68.6 | 118.6 | 0.45 |
| node26 | v26.14.0 | nest | oui | 10159 | 4.20 | 13.74 | 99.8 | 127.5 | 2.70 |
| bun | 1.4.5 | hono | oui | 12925 | 3.25 | 11.50 | 34.3 | 51.6 | 1.20 |
| bun | 1.4.5 | nest | oui | 9567 | 4.67 | 14.42 | 68.3 | 105.0 | 1.69 |
| deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) | hono | oui | 31769 | 1.49 | 2.60 | 51.2 | 62.4 | 0.49 |
| deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) | nest | oui | 13407 | 3.10 | 12.28 | 80.3 | 189.7 | 4.07 |

| Runtime | pg | pg-boss | drizzle-orm | NestJS 12 | Fin de support |
|---|---|---|---|---|---|
| node22 | OK | OK | OK | OK | 2027-04-30 (maintenance LTS) |
| node24 | OK | OK | OK | OK | 2028-04-30 (maintenance LTS depuis 2026-10-20) |
| node26 | OK | OK | OK | OK | 2029-04-30 (Active LTS depuis 2026-10-28) |
| bun | OK | OK | OK | OK | pas de LTS : seule la dernière version est maintenue |
| deno | OK | OK | OK | OK | pas de LTS : seule la dernière mineure 2.x est maintenue |
