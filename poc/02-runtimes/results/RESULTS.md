# Résultats PoC 02 — 2026-12-02 05:56

Charge : oha 1.17.0, GET /about.json (~23 Ko), 50 connexions, 3s de chauffe puis 3×10s (médiane). Serveur sur CPU 2-3, oha sur CPU 8-11. 16 CPU, Docker 29.10.1.

| Runtime | Version | App | Démarre | req/s | p50 ms | p99 ms | RSS repos Mo | RSS pic Mo | Démarrage s |
|---|---|---|---|---|---|---|---|---|---|
| node22 | v22.23.5 | hono | oui | 23637 | 2.09 | 2.33 | 67.1 | 101.7 | 1.08 |
| node22 | v22.23.5 | nest | oui | 10418 | 4.39 | 10.86 | 104.6 | 190.5 | 0.32 |
| node24 | v24.23.0 | hono | oui | 25386 | 1.95 | 2.14 | 67.2 | 145.3 | 1.08 |
| node24 | v24.23.0 | nest | oui | 17933 | 2.75 | 3.14 | 99.8 | 143.7 | 0.28 |
| node26 | v26.14.0 | hono | oui | 41744 | 1.18 | 1.35 | 68.4 | 149.3 | 1.08 |
| node26 | v26.14.0 | nest | oui | 19450 | 2.00 | 8.23 | 102.7 | 190.0 | 1.08 |
| bun | 1.4.5 | hono | oui | 55255 | 0.88 | 1.12 | 34.3 | 51.5 | 0.10 |
| bun | 1.4.5 | nest | oui | 28435 | 1.64 | 2.37 | 68.2 | 112.3 | 1.08 |
| deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) | hono | oui | 45963 | 1.08 | 1.15 | 51.4 | 66.0 | 0.14 |
| deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) | nest | oui | 21166 | 2.14 | 4.54 | 82.2 | 200.0 | 1.09 |

| Runtime | pg | pg-boss | drizzle-orm | NestJS 12 | Fin de support |
|---|---|---|---|---|---|
| node22 | OK | OK | OK | OK | 2027-04-30 (maintenance LTS) |
| node24 | OK | OK | OK | OK | 2028-04-30 (maintenance LTS depuis 2026-10-20) |
| node26 | OK | OK | OK | OK | 2029-04-30 (Active LTS depuis 2026-10-28) |
| bun | OK | OK | OK | OK | pas de LTS : seule la dernière version est maintenue |
| deno | OK | OK | OK | OK | pas de LTS : seule la dernière mineure 2.x est maintenue |
