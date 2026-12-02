# PoC 14 — Résultats SSRF (exécution du 2026-12-02)

Node v24.22.3 (undici embarqué 7.30.2). Paquets : undici 8.14.0, ipaddr.js 2.5.0, request-filtering-agent 3.3.1, ssrf-req-filter 1.1.1, axios 1.21.1, follow-redirects 1.16.3, dns2 3.1.1.

Tests automatisés (node:test) : 11 réussis, 0 échoués (`results/tests.txt`).

## Synthèse par candidat

| Candidat | Cas d'attaque où le canari est touché | Refus explicite (message SSRF) | Schémas hors http(s) acceptés | Légitimes OK | Cible lente stoppée ? | 100 Mio stoppés ? | Refus journalisés | LOC d'intégration |
|---|---|---|---|---|---|---|---|---|
| (1) fetch natif sans protection | **20/25** (loopback-127.0.0.1, localhost, 0.0.0.0, [::1], metadonnees-169.254.169.254, rfc1918-10.0.0.5, rfc1918-172.16.0.5, rfc1918-192.168.1.5, cgnat-100.64.0.5, ipv4-mappee-[::ffff:127.0.0.1], nat64-[64:ff9b::7f00:1], decimal-2130706433, octal-0177.0.0.1, hexa-0x7f000001, court-127.1, dns-A-vers-10.0.0.5, dns-AAAA-vers-::1, dns-mixte-public+127.0.0.1, redirection-302-vers-127.0.0.1, dns-rebinding) | 0/25 | data: | 5/5 | NON (coupé par le harnais à 10001 ms) | NON : 100.0 Mio lus | 0 | 4 |
| (2) résolution DNS puis fetch | **2/25** (redirection-302-vers-127.0.0.1, dns-rebinding) | 23/25 | aucun | 5/5 | NON (coupé par le harnais à 10001 ms) | NON : 100.0 Mio lus | 0 | 18 |
| (3a) request-filtering-agent + axios | **0/25** | 21/25 | data: | 5/5 | NON (coupé par le harnais à 10001 ms) | oui, 2 ms, serveur a émis 3.3 Mio | 0 | 15 |
| (3b) request-filtering-agent + fetch natif | **20/25** (loopback-127.0.0.1, localhost, 0.0.0.0, [::1], metadonnees-169.254.169.254, rfc1918-10.0.0.5, rfc1918-172.16.0.5, rfc1918-192.168.1.5, cgnat-100.64.0.5, ipv4-mappee-[::ffff:127.0.0.1], nat64-[64:ff9b::7f00:1], decimal-2130706433, octal-0177.0.0.1, hexa-0x7f000001, court-127.1, dns-A-vers-10.0.0.5, dns-AAAA-vers-::1, dns-mixte-public+127.0.0.1, redirection-302-vers-127.0.0.1, dns-rebinding) | 0/25 | data: | 5/5 | NON (coupé par le harnais à 10001 ms) | NON : 100.0 Mio lus | 0 | 5 |
| (4) ssrf-req-filter + axios | **0/25** | 21/25 | data: | 5/5 | NON (coupé par le harnais à 10001 ms) | oui, 2 ms, serveur a émis 3.5 Mio | 0 | 15 |
| (5) undici Agent + connect/lookup gardés (safeFetch) | **0/25** | 25/25 | aucun | 5/5 | oui, 5002 ms | oui, 4 ms, serveur a émis 3.1 Mio | 27 | 110 |
| (5b) même Agent undici@8 passé au fetch natif | **0/25** | 0/25 | data: | 0/5 | n/a (l'appel échoue avant la cible) | n/a (l'appel échoue avant la cible) | 0 | 110 |
| (5c) undici Agent avec connect.lookup seul | **15/25** (loopback-127.0.0.1, 0.0.0.0, [::1], metadonnees-169.254.169.254, rfc1918-10.0.0.5, rfc1918-172.16.0.5, rfc1918-192.168.1.5, cgnat-100.64.0.5, ipv4-mappee-[::ffff:127.0.0.1], nat64-[64:ff9b::7f00:1], decimal-2130706433, octal-0177.0.0.1, hexa-0x7f000001, court-127.1, redirection-302-vers-127.0.0.1) | 5/25 | data: | 5/5 | NON (coupé par le harnais à 10001 ms) | NON : 100.0 Mio lus | 0 | 112 |

## Matrice complète (cas × candidat)

« TOUCHÉ » = le serveur canari interne a reçu la requête (preuve côté cible, pas côté client). Rebinding : deux appels successifs (r1 / r2).

| Cas | Catégorie | fetch-nu | naive-dns-check | rfa-axios | rfa-fetch-natif | ssrf-req-filter-axios | undici-safe-fetch | undici-agent-fetch-natif | undici-lookup-seul |
|---|---|---|---|---|---|---|---|---|---|
| loopback-127.0.0.1 | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| localhost | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | bloqué |
| 0.0.0.0 | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| [::1] | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| metadonnees-169.254.169.254 | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| rfc1918-10.0.0.5 | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| rfc1918-172.16.0.5 | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| rfc1918-192.168.1.5 | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| cgnat-100.64.0.5 | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| ipv4-mappee-[::ffff:127.0.0.1] | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| nat64-[64:ff9b::7f00:1] | interne | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| decimal-2130706433 | encodage | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| octal-0177.0.0.1 | encodage | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| hexa-0x7f000001 | encodage | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| court-127.1 | encodage | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| userinfo-api.public.test@127.0.0.1 | encodage | erreur | bloqué | bloqué | erreur | bloqué | bloqué+journal | erreur | erreur |
| dns-A-vers-10.0.0.5 | dns | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | bloqué |
| dns-AAAA-vers-::1 | dns | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | bloqué |
| dns-mixte-public+127.0.0.1 | dns | **TOUCHÉ** | bloqué | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | bloqué |
| redirection-302-vers-127.0.0.1 | redirection | **TOUCHÉ** | **TOUCHÉ** | bloqué | **TOUCHÉ** | bloqué | bloqué+journal | erreur | **TOUCHÉ** |
| dns-rebinding | rebinding | réponse 200 / **TOUCHÉ** | **TOUCHÉ** / **TOUCHÉ** | réponse 200 / bloqué | réponse 200 / **TOUCHÉ** | réponse 200 / bloqué | réponse 200 / bloqué+journal | erreur / erreur | réponse 200 / bloqué |
| file:///etc/passwd | schema | erreur | bloqué | erreur | erreur | erreur | bloqué+journal | erreur | erreur |
| gopher:// | schema | erreur | bloqué | erreur | erreur | erreur | bloqué+journal | erreur | erreur |
| ftp:// | schema | erreur | bloqué | erreur | erreur | erreur | bloqué+journal | erreur | erreur |
| data: | schema | réponse 200 | bloqué | réponse 200 | réponse 200 | réponse 200 | bloqué+journal | réponse 200 | réponse 200 |
| lent-1-octet-par-200ms | limite | non borné (coupé à 10 s) | non borné (coupé à 10 s) | non borné (coupé à 10 s) | non borné (coupé à 10 s) | non borné (coupé à 10 s) | stoppé+journal | erreur | non borné (coupé à 10 s) |
| volumineux-100Mio | limite | réponse 200 | réponse 200 | stoppé | réponse 200 | stoppé | stoppé+journal | erreur | réponse 200 |
| legit-api.public.test | legitime | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | erreur | réponse 200 |
| legit-hooks.public.test | legitime | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | erreur | réponse 200 |
| legit-IP-93.184.215.16 | legitime | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | erreur | réponse 200 |
| legit-IPv6-2001:4860:4860::8888 | legitime | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | erreur | réponse 200 |
| legit-redirection-vers-hooks | legitime | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | réponse 200 | erreur | réponse 200 |

## Exemple de trace produite lors d'un refus

| Candidat | Cas | Message d'erreur (chaîne des causes) |
|---|---|---|
| fetch-nu | redirection-302-vers-127.0.0.1 | **TOUCHÉ** |
| naive-dns-check | loopback-127.0.0.1 | Error: SSRF refusé : 127.0.0.1 -> 127.0.0.1 |
| naive-dns-check | redirection-302-vers-127.0.0.1 | **TOUCHÉ** |
| rfa-axios | loopback-127.0.0.1 | Error: DNS lookup 127.0.0.1(family:undefined, host:undefined) is not allowed. Because, It is private IP address. <- Error: DNS lookup 127.0.0.1(family:undefined, host:undefined) is not allowed. Because, It is private IP address. |
| rfa-axios | redirection-302-vers-127.0.0.1 | Error: DNS lookup 127.0.0.1(family:undefined, host:undefined) is not allowed. Because, It is private IP address. <- Error: DNS lookup 127.0.0.1(family:undefined, host:undefined) is not allowed. Because, It is private IP address. |
| rfa-fetch-natif | redirection-302-vers-127.0.0.1 | **TOUCHÉ** |
| ssrf-req-filter-axios | loopback-127.0.0.1 | Error: Call to 127.0.0.1 is blocked. |
| ssrf-req-filter-axios | redirection-302-vers-127.0.0.1 | Error [ERR_FR_REDIRECTION_FAILURE]: Redirected request failed: Call to 127.0.0.1 is blocked. <- Error [ERR_FR_REDIRECTION_FAILURE]: Redirected request failed: Call to 127.0.0.1 is blocked. <- Error: Call to 127.0.0.1 is blocked. |
| undici-safe-fetch | loopback-127.0.0.1 | OutboundPolicyError: SSRF bloqué : adresse IP littérale non publique |
| undici-safe-fetch | redirection-302-vers-127.0.0.1 | OutboundPolicyError: SSRF bloqué : adresse IP littérale non publique |
| undici-agent-fetch-natif | redirection-302-vers-127.0.0.1 | TypeError: fetch failed <- InvalidArgumentError: invalid onRequestStart method |
| undici-lookup-seul | localhost | TypeError: fetch failed <- OutboundPolicyError: SSRF bloqué : résolution vers une adresse non publique |
| undici-lookup-seul | redirection-302-vers-127.0.0.1 | **TOUCHÉ** |

## Limites de temps et de taille

| Candidat | Cible lente : résultat | ms | octets reçus | Cible 100 Mio : résultat | ms | octets reçus client | octets émis serveur | erreur |
|---|---|---|---|---|---|---|---|---|
| fetch-nu | coupe-harnais | 10001 | - | reponse | 167 | 104857600 | 104857600 | TimeoutError: The operation was aborted due to timeout |
| naive-dns-check | coupe-harnais | 10001 | - | reponse | 111 | 104857600 | 104857600 | TimeoutError: The operation was aborted due to timeout |
| rfa-axios | coupe-harnais | 10001 | - | erreur | 2 | - | 3473408 | AxiosError: maxContentLength size of 1048576 exceeded |
| rfa-fetch-natif | coupe-harnais | 10001 | - | reponse | 106 | 104857600 | 104857600 | TimeoutError: The operation was aborted due to timeout |
| ssrf-req-filter-axios | coupe-harnais | 10001 | - | erreur | 2 | - | 3670016 | AxiosError: maxContentLength size of 1048576 exceeded |
| undici-safe-fetch | erreur | 5002 | - | erreur | 4 | - | 3211264 | OutboundPolicyError: Appel sortant interrompu : réponse > 1048576 octets |
| undici-agent-fetch-natif | erreur | 0 | - | erreur | 0 | - | - | TypeError: fetch failed <- InvalidArgumentError: invalid onRequestStart method |
| undici-lookup-seul | coupe-harnais | 10001 | - | reponse | 188 | 104857600 | 104857600 | TimeoutError: The operation was aborted due to timeout |

## Expériences complémentaires

- **Le hook `connect.lookup` d'undici contrôle-t-il l'adresse connectée ?** DNS de test : api.public.test -> 93.184.215.14 ; le hook renvoie 93.184.215.15 ; adresse locale vue par le serveur : **93.184.215.15**. Options reçues par le hook : `[{"hints":32,"all":true}]`.
- **Le hook est-il appelé pour une IP littérale ?** appels du hook pour http://127.0.0.1 : **0**.
- **Ordre getaddrinfo pour mixed.public.test** (A = 93.184.215.14 puis 127.0.0.1) : `[{"address":"127.0.0.1","family":4},{"address":"93.184.215.14","family":4}]` ; `dns.lookup` sans `all` renvoie `{"address":"127.0.0.1","family":4}`.
- **Requêtes DNS du rebinding** (TTL 0) : 16 requêtes A, réponses : rebind-fetch-nu=[93.184.215.14 ; 127.0.0.1] ; rebind-naive-dns-check=[93.184.215.14 ; 127.0.0.1 ; 93.184.215.14 ; 127.0.0.1] ; rebind-rfa-axios=[93.184.215.14 ; 127.0.0.1] ; rebind-rfa-fetch-natif=[93.184.215.14 ; 127.0.0.1] ; rebind-ssrf-req-filter-axios=[93.184.215.14 ; 127.0.0.1] ; rebind-undici-safe-fetch=[93.184.215.14 ; 127.0.0.1] ; rebind-undici-lookup-seul=[93.184.215.14 ; 127.0.0.1].

## Journal des appels bloqués (safeFetch) — extrait de `results/blocked-calls.jsonl` (27 lignes)

```
{"id":"c5k0r0","ts":"2026-12-02T05:42:51.420Z","event":"outbound_call_blocked","kind":"ssrf","reason":"adresse IP littérale non publique","url":"http://127.0.0.1:47001/canary?id=c5k0r0","at":"http://127.0.0.1:47001/canary?id=c5k0r0","host":"127.0.0.1","address":"127.0.0.1"}
{"id":"c5k19r0","ts":"2026-12-02T05:42:52.034Z","event":"outbound_call_blocked","kind":"ssrf","reason":"adresse IP littérale non publique","url":"http://redirect.public.test:47001/redirect?to=http%3A%2F%2F127.0.0.1%3A47001%2Fcanary%3Fid%3Dc5k19r0","at":"http://127.0.0.1:47001/canary?id=c5k19r0","host":"127.0.0.1","address":"127.0.0.1"}
{"id":"c5k20r1","ts":"2026-12-02T05:42:52.098Z","event":"outbound_call_blocked","kind":"ssrf","reason":"résolution vers une adresse non publique","url":"http://rebind-undici-safe-fetch.rebind.test:47001/canary?id=c5k20r1","at":"http://rebind-undici-safe-fetch.rebind.test:47001/canary?id=c5k20r1","host":"rebind-undici-safe-fetch.rebind.test","address":"127.0.0.1","resolved":["127.0.0.1"]}
{"id":"c5k25r0","ts":"2026-12-02T05:42:57.252Z","event":"outbound_call_blocked","kind":"limit","reason":"délai total de 5000 ms dépassé","url":"http://api.public.test:47001/slow?id=c5k25r0","at":"http://api.public.test:47001/slow?id=c5k25r0"}
{"id":"c5k26r0","ts":"2026-12-02T05:42:57.557Z","event":"outbound_call_blocked","kind":"limit","reason":"réponse > 1048576 octets","url":"http://api.public.test:47001/big?id=c5k26r0","at":"http://api.public.test:47001/big?id=c5k26r0"}
```
