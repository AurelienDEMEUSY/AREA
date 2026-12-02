# Résultats PoC 01 — 2026-12-02 06:22

Charge : oha 1.17.0, 50 connexions, 3s de chauffe puis 3×10s (médiane). Serveur épinglé sur CPU 2-3, oha sur CPU 8-11. Machine : 16 CPU, Docker 29.10.1.

| Candidat | GET req/s | GET p50/p99 ms | POST req/s | POST p50/p99 ms | RSS repos Mo | RSS pic Mo | Démarrage s | Image Mo | Dépendances | Install Mo | LOC | 400 dans OpenAPI | Réponses d'erreur documentées | Source unique | DI/modules | Contrat |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NestJS 12.6.3 (Express) + nestjs-zod 5.6.0 | 17019 | 2.89 / 3.54 | 37705 | 1.30 / 1.83 | 119.6 | 193.4 | 1.09 | 407.8 | 105 | 36.9 | 45 | non | — | oui | oui | OK |
| NestJS 12.6.3 (Fastify) + nestjs-zod 5.6.0 | 24394 | 2.03 / 2.26 | 64886 | 0.76 / 1.03 | 120.6 | 195.5 | 1.09 | 419.7 | 86 | 43.0 | 46 | non | — | oui | oui | OK |
| Fastify 5.12.8 + TypeBox 1.4.7 | 25603 | 1.93 / 2.17 | 84908 | 0.58 / 0.85 | 115.2 | 187.5 | 1.09 | 354.6 | 58 | 11.3 | 29 | non | — | oui | non | OK |
| Hono 4.13.23 (Node) + @hono/zod-openapi 1.6.3 | 25120 | 1.97 / 2.20 | 63999 | 0.77 / 1.01 | 100.9 | 185.1 | 1.09 | 344.4 | 8 | 8.5 | 30 | non | — | oui | non | OK |
| Express 5.3.0 + Zod 4.6.7 + zod-openapi 6.0.3 | 18531 | 2.65 / 3.11 | 46563 | 1.04 / 1.45 | 97.7 | 172.4 | 1.08 | 343.2 | 67 | 8.3 | 40 | non | — | partiel | non | OK |
| AdonisJS 7.7.2 (starter API) + VineJS 4 | 12850 | 3.81 / 4.58 | 16047 | 3.04 / 3.73 | 137.6 | 295.1 | 0.45 | 500.5 | 380 | 107.3 | 74 | pas de spec | — | non | oui | OK |
| Elysia 1.4.32 (Bun 1.4.5) + @elysiajs/openapi 1.4.17 | 59137 | 0.82 / 1.61 | 149885 | 0.32 / 0.54 | 50.8 | 64.3 | 1.08 | 335.2 | 20 | 33.7 | 29 | non | — | oui | non | OK |
| FastAPI 0.165.0 + Pydantic 2.14.4 (uvicorn 0.55.0, Python 3.14) | 985 | 50.00 / 99.93 | 11217 | 4.44 / 4.78 | 55.7 | 56.4 | 0.35 | 248.2 | 20 | 42.5 | 29 | non | 422 | oui | partiel | OK |
| Huma 2.41.0 (Go 1.27.4, net/http) | 15551 | 2.86 / 8.79 | 49242 | 0.85 / 3.07 | 13.0 | 16.7 | 1.08 | 18.4 | 2 | 19.4 | 59 | non | default | oui | non | OK |
| Spring Boot 4.2.0 + springdoc 3.2.1 (Java 25) | 23261 | 1.91 / 8.94 | 72219 | 0.67 / 1.40 | 208.3 | 445.7 | 2.08 | 543.3 | 49 | 23.1 | 56 | non | — | oui | oui | OK |
| ASP.NET Core 11.0 minimal API + Microsoft.AspNetCore.OpenApi 11.0.0 | 41854 | 1.16 / 2.85 | 85600 | 0.53 / 1.48 | 77.8 | 112.8 | 0.29 | 391.2 | 2 | 0.8 | 21 | non | — | oui | oui | KO |
| Axum 0.8.9 + utoipa 6.0.0 + validator 0.21.0 (Rust 1.100.1) | 14069 | 3.58 / 5.40 | 147021 | 0.33 / 0.55 | 5.0 | 11.3 | 1.08 | 119.6 | 97 | 65.9 | 68 | non | — | partiel | non | OK |
