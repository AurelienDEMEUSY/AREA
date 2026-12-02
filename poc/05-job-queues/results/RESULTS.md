# Résultats PoC 05 : files de jobs

Exécution du 2026-12-02T05:03:33.176Z, Node v24.22.3, 3 runs de débit (médiane), 20000 jobs par run, durée totale 500 s.

Mesures provisoires : d'autres PoC chargeaient la machine pendant l'exécution.

## Débit et empreinte (g, h)

| Candidat | Enqueue (jobs/s) | Traitement (jobs/s) | Latence enqueue→début p50 / p99 sous rafale (ms) | Latence à vide p50 / p99 (ms) | Conteneurs en plus | RAM infra au repos | RAM infra pic pendant (g) | Licence |
|---|---|---|---|---|---|---|---|---|
| SQL maison (SKIP LOCKED) | 266667 | 4995 | 2566 / 3231 | 25 / 64 | 0 | postgres 36 Mio | postgres 94.6 Mio | n/a (code maison) / PostgreSQL License |
| pg-boss | 52219 | 10005 | 269 / 477 | 2 / 3 | 0 | postgres 36 Mio | postgres 159.9 Mio | MIT |
| Graphile Worker | 64516 | 9872 | 539 / 1003 | 1 / 2 | 0 | postgres 36 Mio | postgres 161.3 Mio | MIT |
| BullMQ (backend PostgreSQL) | 9443 | 8061 | 488 / 1137 | 1 / 4 | 0 | postgres 36 Mio | postgres 228 Mio | MIT |
| BullMQ (Valkey) | 10081 | 9980 | 473 / 685 | 1 / 2 | 1 | valkey 11.9 Mio | valkey 39 Mio | MIT (BullMQ) / BSD-3-Clause (Valkey) |
| RabbitMQ (amqplib, DLX) | 84388 | 41841 | 120 / 162 | 1 / 2 | 1 | rabbitmq 232.7 Mio | rabbitmq 223.4 Mio | MIT (amqplib) / MPL-2.0 (RabbitMQ) |

## Tests fonctionnels (a) à (f)

### SQL maison (SKIP LOCKED) (pg@8.23.1, PostgreSQL 18.7)

- (a) enqueue transactionnel : OK : job annulé avec le rollback (absent), présent après commit (true)
- (b) crash du worker : OK : ré-exécuté 10.0 s après le SIGKILL, 2 exécutions, perte : non
- (c) arrêt / 1000 jobs / redémarrage : OK : 1000/1000 traités, 0 doublon(s), 0 manquant(s), vidage 203 ms
- (d) retries et dead-letter : OK : 3 tentatives, délais observés 1009 / 2018 ms ; dead-letter oui après 3 tentatives ; rejeu OK
- (e) planification sur 3 répliques (60 s) : OK : 7 ticks (pas 10 s), exécutions par tick [1, 1, 1, 1, 1, 1, 1] (total 7 pour 6 occurrences attendues), 1re exécution 1005 ms après le démarrage des répliques
- (f) job différé de 60 s + crash du worker : OK : déclenché à 60.0 s (retard 27 ms), 1 exécution(s)

### pg-boss (pg-boss@12.40.1, PostgreSQL 18.7)

- (a) enqueue transactionnel : OK : job annulé avec le rollback (absent), présent après commit (true)
- (b) crash du worker : OK : ré-exécuté 11.1 s après le SIGKILL, 2 exécutions, perte : non
- (c) arrêt / 1000 jobs / redémarrage : OK : 1000/1000 traités, 0 doublon(s), 0 manquant(s), vidage 101 ms
- (d) retries et dead-letter : OK : 3 tentatives, délais observés 1500 / 4000 ms ; dead-letter oui après 3 tentatives ; rejeu OK
- (e) planification sur 3 répliques (60 s) : ÉCHEC : 4 ticks (pas 10 s), exécutions par tick [3, 1, 1, 1] (total 6 pour 6 occurrences attendues), 1re exécution 29872 ms après le démarrage des répliques
- (f) job différé de 60 s + crash du worker : OK : déclenché à 60.1 s (retard 127 ms), 1 exécution(s)

### Graphile Worker (graphile-worker@0.18.0, PostgreSQL 18.7)

- (a) enqueue transactionnel : OK : job annulé avec le rollback (absent), présent après commit (true)
- (b) crash du worker : ÉCHEC : pas ré-exécuté en 45 s (perte tant que le verrou n'expire pas)
- (c) arrêt / 1000 jobs / redémarrage : OK : 1000/1000 traités, 0 doublon(s), 0 manquant(s), vidage 154 ms
- (d) retries et dead-letter : OK : 3 tentatives, délais observés 4002 / 8005 ms ; dead-letter oui après 3 tentatives ; rejeu OK
- (e) planification sur 3 répliques (60 s) : OK : 1 ticks (pas 60 s), exécutions par tick [1] (total 1 pour 1 occurrences attendues), 1re exécution 37369 ms après le démarrage des répliques
- (f) job différé de 60 s + crash du worker : OK : déclenché à 60.6 s (retard 562 ms), 1 exécution(s)

### BullMQ (backend PostgreSQL) (bullmq@6.7.10 (createPostgresBackend), PostgreSQL 18.7)

- (a) enqueue transactionnel : NON transactionnel : job orphelin après rollback = true
- (b) crash du worker : OK : ré-exécuté 10.1 s après le SIGKILL, 2 exécutions, perte : non
- (c) arrêt / 1000 jobs / redémarrage : OK : 1000/1000 traités, 0 doublon(s), 0 manquant(s), vidage 203 ms
- (d) retries et dead-letter : OK : 3 tentatives, délais observés 1006 / 2003 ms ; dead-letter oui après 3 tentatives ; rejeu OK
- (e) planification sur 3 répliques (60 s) : OK : 6 ticks (pas 10 s), exécutions par tick [1, 1, 1, 1, 1, 1] (total 6 pour 6 occurrences attendues), 1re exécution 6432 ms après le démarrage des répliques
- (f) job différé de 60 s + crash du worker : OK : déclenché à 60.0 s (retard 10 ms), 1 exécution(s)

### BullMQ (Valkey) (bullmq@6.7.10, ioredis@6.1.0, Valkey 9.2.1)

- (a) enqueue transactionnel : NON transactionnel : job orphelin après rollback = true
- (b) crash du worker : OK : ré-exécuté 10.1 s après le SIGKILL, 2 exécutions, perte : non
- (c) arrêt / 1000 jobs / redémarrage : OK : 1000/1000 traités, 0 doublon(s), 0 manquant(s), vidage 152 ms
- (d) retries et dead-letter : OK : 3 tentatives, délais observés 1014 / 2030 ms ; dead-letter oui après 3 tentatives ; rejeu OK
- (e) planification sur 3 répliques (60 s) : OK : 7 ticks (pas 10 s), exécutions par tick [1, 1, 1, 1, 1, 1, 1] (total 7 pour 7 occurrences attendues), 1re exécution 67 ms après le démarrage des répliques
- (f) job différé de 60 s + crash du worker : OK : déclenché à 60.0 s (retard 29 ms), 1 exécution(s)

### RabbitMQ (amqplib, DLX) (amqplib@2.4.3, RabbitMQ 4.4.1)

- (a) enqueue transactionnel : NON transactionnel : job orphelin après rollback = true
- (b) crash du worker : OK : ré-exécuté 0.1 s après le SIGKILL, 2 exécutions, perte : non
- (c) arrêt / 1000 jobs / redémarrage : OK : 1000/1000 traités, 0 doublon(s), 0 manquant(s), vidage 103 ms
- (d) retries et dead-letter : OK : 3 tentatives, délais observés 1004 / 2004 ms ; dead-letter oui après 3 tentatives ; rejeu OK
- (e) planification sur 3 répliques (60 s) : non supporté (pas de planificateur intégré : chaque réplique devrait lancer son propre timer (= baseline naïve))
- (f) job différé de 60 s + crash du worker : OK : déclenché à 60.0 s (retard 12 ms), 1 exécution(s)

### Baseline naïve (node-cron dans chaque réplique, comme @nestjs/schedule)

- (e) 6 ticks de 10 s, exécutions par tick [3, 3, 3, 3, 3, 3] (total 18 pour 6 occurrences attendues)
