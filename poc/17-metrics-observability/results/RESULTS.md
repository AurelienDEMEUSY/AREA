# PoC 17 — résultats bruts (2026-12-02T06:03Z)

Exécutions en base : 200600 (dont 200000 runs historiques). Runs pendant le test : {"48021":120,"48022":80,"48023":120,"48024":80,"48025":120,"48026":80} en 0.798 s. Durée totale : 37 s.

## Divergence (2 instances par mode, Prometheus scrape les deux)

Vérité en base avant redémarrage : **200600** runs terminés, dont 600 depuis le début du test ; AREA qui échoue le plus : 42 (tout l'historique), 7 (depuis le début du test). Vue web `/stats` : {"runs":200600,"failed":16220,"most_failing_area":42}.

| Mode | /metrics direct (A, B) | sum() | sum(max by) | sum(increase[17s]) | sum(max by(increase)) | AREA la plus en échec |
|---|---|---|---|---|---|---|
| (1) @prometheus-io/client, calcul au scrape (SQL) | A=200600, B=200600 | 401200 | 200600 | 1366.7 | 684.5 | 42 |
| (2) prom-client, compteurs en mémoire | A=120, B=80 | 200 | 120 | 0 | 0 | 7 |
| (3) OpenTelemetry SDK + exporteur Prometheus | A=120, B=80 | 200 | 120 | 0 | 0 | 7 |
| (4) sql_exporter (aucun code) | exporter=200600 | 200600 | 200600 | 660.2 | 660.3 | 42 |

Après redémarrage de l'instance A de chaque mode (base : **200600**, 600 depuis le début) :

| Mode | /metrics direct (A, B) | sum() | sum(max by) | sum(increase[24s]) | sum(max by(increase)) | AREA la plus en échec |
|---|---|---|---|---|---|---|
| (1) @prometheus-io/client, calcul au scrape (SQL) | A=200600, B=200600 | 401200 | 200600 | 1377 | 689.3 | 42 |
| (2) prom-client, compteurs en mémoire | A=0, B=80 | 80 | 80 | 0 | 0 | 7 |
| (3) OpenTelemetry SDK + exporteur Prometheus | A=0, B=80 | 80 | 80 | 0 | 0 | 7 |
| (4) sql_exporter (aucun code) | exporter=200600 | 200600 | 200600 | 673.2 | 673.2 | 42 |

Un seul magasin (valeur dédoublonnée = base, avant et après redémarrage) : pgscrape oui, promclient **non**, otel **non**, sqlexporter oui.

## Latence de scrape (50 requêtes par cible, en alternance, Prometheus en pause)

| Mode | Lignes de code/config | p50 sans index | p95 sans index | p50 avec index | p95 avec index | Taille réponse |
|---|---|---|---|---|---|---|
| (1) @prometheus-io/client, calcul au scrape (SQL) | 32 | 20.2 ms | 21.1 ms | 17 ms | 19 ms | 52579 o |
| (2) prom-client, compteurs en mémoire | 12 | 0.600 ms | 0.700 ms | n/a | n/a | 678 o |
| (3) OpenTelemetry SDK + exporteur Prometheus | 13 | 0.500 ms | 0.700 ms | n/a | n/a | 240 o |
| (4) sql_exporter (aucun code) | 44 | 20.4 ms | 22.2 ms | 17.9 ms | 19.6 ms | 52793 o |

Plans (EXPLAIN ANALYZE) : comptes par AREA 14.1 ms [Aggregate > Gather Merge > Sort > Aggregate > Seq Scan] → 12.1 ms [Aggregate > Gather Merge > Aggregate > Index Only Scan (executions_metrics_idx)] ; histogramme 10.6 ms [Aggregate > Gather > Aggregate > Seq Scan] → 8.783 ms [Aggregate > Gather > Aggregate > Index Only Scan (executions_metrics_idx)].

## Compatibilité Prometheus prometheus, version 3.16.0 (branch: HEAD, revision: e2e28adeee2c5883d000fc82aca6008cfbf7e96d)

- area-otel 127.0.0.1:48025 : up
- area-otel 127.0.0.1:48026 : up
- area-pgscrape 127.0.0.1:48021 : up
- area-pgscrape 127.0.0.1:48022 : up
- area-promclient 127.0.0.1:48023 : up
- area-promclient 127.0.0.1:48024 : up
- area-sqlexporter 127.0.0.1:48015 : up

## Grafana 13.2.7 (provisionné : oui, tableau de bord HTTP 200 en anonyme)

| Panneau | HTTP | Données | Valeurs |
|---|---|---|---|
| Runs sur la période | 200 | oui | ·=635.2 |
| Taux d'échec sur la période | 200 | oui | ·=0.110 |
| Durée p95 sur la période | 200 | oui | ·=0.105 |
| Runs (historique complet) | 200 | oui | ·=200600 |
| Runs par minute | 200 | oui | failed=73.3 ; succeeded=593.3 |
| AREA qui échouent le plus (période) | 200 | oui | 7=31.8 ; 19=6.363 ; 1=6.363 ; 17=6.363 ; 18=6.363 |

Base, 15 dernières minutes : 601 runs terminés ; AREA la plus en échec : 7.

## Immuabilité des runs terminés (trigger + droits par colonne)

| Rôle | Action | Attendu | Obtenu | OK | Message |
|---|---|---|---|---|---|
| area_app | UPDATE d'un run terminé | refused | refused | oui | executions: run 41 terminé (failed), réécriture interdite |
| area_app | DELETE d'un run terminé | refused | refused | oui | permission denied for table executions |
| area_app | TRUNCATE executions | refused | refused | oui | permission denied for table executions |
| area_app | désactiver le trigger | refused | refused | oui | must be owner of table executions |
| area_app | cycle normal running → succeeded | accepted | accepted | oui |  |
| postgres | UPDATE d'un run terminé (superutilisateur propriétaire) | refused | refused | oui | executions: run 41 terminé (failed), réécriture interdite |
| postgres | TRUNCATE (superutilisateur propriétaire) | refused | refused | oui | executions: TRUNCATE interdit (historique immuable) |
| postgres | contournement : DISABLE TRIGGER puis UPDATE (annulé par ROLLBACK) | accepted | accepted | oui |  |
| area_append_only | variante REVOKE : UPDATE d'un run terminé | refused | refused | oui | permission denied for table executions |
| area_append_only | variante REVOKE : cycle running → succeeded (bloqué aussi) | refused | refused | oui | permission denied for table executions |

Ligne visée intacte après les tests : oui.

## Versions

- PostgreSQL 18.7 (Debian 18.7-1.pgdg13+5), Node v24.22.3, sql_exporter, version 0.24.14 (branch: HEAD, revision: cce243693a7865068e3247725ec087d809310025)
- npm : @prometheus-io/client 0.16.1, prom-client 15.1.3, @opentelemetry/sdk-metrics 3.1.1, @opentelemetry/exporter-prometheus 0.301.2, @opentelemetry/api 1.10.0, pg 8.23.1
- images : postgres@sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328, burningalchemist/sql_exporter@sha256:9ca0661972dbe8a31b7ebe38f9e3fe11699a1e0104a3bd887701cf9fc7d89e82, prom/prometheus@sha256:e04987641b57704f408e31f6373ba4138ecf27cb4a165d24aabb6c38fddd0f06, grafana/grafana@sha256:9fd7619deb8923fc422f2183c3f82fc8dc2f668fd2b54b087336f597cfd92b0d
