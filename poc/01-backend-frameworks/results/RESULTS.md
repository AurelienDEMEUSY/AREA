# Résultats PoC 01 — 2026-12-02 (PROVISOIRES, run interrompu)

Le run complet (12 candidats, 3 × 10 s) a été **interrompu** à la demande du coordinateur pendant la phase de build.
Seul un essai court a abouti : `CANDIDATES="hono go-huma" RUNS=1 DURATION=3s`, machine chargée (load ≈ 15-20/16 CPU),
oha 1.17.0, 50 connexions, 3 s de chauffe, 1 × 3 s. Démarrage mesuré à l'époque depuis `docker run` (latence du démon
Docker incluse, très bruitée) ; `bench.py` mesure désormais depuis `State.StartedAt`.

| Candidat | GET req/s | GET p50/p99 ms | POST req/s | POST p50/p99 ms | RSS repos Mo | RSS pic Mo | Démarrage s* | Image Mo | Dépendances | Install Mo | LOC | Réponses POST documentées | Contrat |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hono 4.13.23 (Node 24) + @hono/zod-openapi 1.6.3 | 20945 | 2.20 / 4.06 | 39604 | 1.13 / 2.86 | 95.9 | 118.3 | 1.10 | 344.4 | 8 | 8.5 | 30 | 201 (pas de 400) | OK |
| Huma 2.41.0 (Go 1.27.4) | 10912 | 3.99 / 13.99 | 31780 | 1.28 / 5.66 | 8.9 | 15.3 | 2.11 | 18.4 | 2 | 19.4 | 59 | 201, default (pas de 400) | OK |
| Tous les autres candidats | non mesuré, interrompu | | | | | | | | | | | voir tableau qualitatif | |

\* démarrage incluant la latence du démon Docker sous charge : non représentatif.

## Mesures ponctuelles hors banc (smoke tests manuels, 2026-12-02)

| Candidat | Build | 201 / 400 structuré | `/openapi.json` | Codes documentés pour POST /workflows | Image Mo | Dépendances (taille) |
|---|---|---|---|---|---|---|
| NestJS 12 Express + nestjs-zod | OK (`--legacy-peer-deps` obligatoire) | OK / OK | OK (3.0.0) | 201 seulement, sans schéma de réponse | non mesuré | non mesuré |
| NestJS 12 Fastify + nestjs-zod | OK (idem) | OK / OK | OK | 201 seulement | non mesuré | non mesuré |
| Fastify 5 + TypeBox | OK | OK / OK (handler d'erreur ajouté) | OK | 201 | non mesuré | non mesuré |
| Express 5 + Zod + zod-openapi | OK | OK / OK | OK (document écrit à la main) | 201 | non mesuré | non mesuré |
| AdonisJS 7.7.2 | OK (`--ignore-scripts`) | OK / OK (422 → 400 à la main) | **404, aucun outil officiel** | — | 500 | 380 paquets (107 Mo) |
| Elysia 1.4.32 (Bun) | OK | OK / OK (422 → 400 à la main) | OK | non relevé | non mesuré | non mesuré |
| FastAPI 0.165 | OK | OK / OK (422 → 400 à la main) | OK | **201, 422** → dérive : le serveur renvoie 400 | non mesuré | non mesuré |
| Spring Boot 4.2 + springdoc 3.2.1 | OK | OK / OK (`@RestControllerAdvice`) | OK | 201 seulement | 543 | non mesuré |
| ASP.NET Core 11 | OK | OK / OK (ProblemDetails natif) | OK | 201 seulement | 391 | 2 paquets (0.8 Mo) |
| Axum 0.8 + utoipa 6 | OK (après correction) | OK / OK, mais champ rapporté `kind` au lieu de `type` | OK | 201 | 120 | 97 crates |
