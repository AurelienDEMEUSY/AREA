# PoC 14 — Protection SSRF des nœuds « réaction HTTP » (SEC-SSRF)

## Question

Dans AREA, un utilisateur configure un nœud « réaction » qui appelle **une URL qu'il fournit**, depuis le serveur NestJS (Node 24). Sans garde-fou, cet appel peut viser `127.0.0.1`, le réseau interne ou le service de métadonnées cloud (`169.254.169.254`) et renvoyer la réponse à l'attaquant : c'est une SSRF.

SEC-SSRF exige : démontrer l'attaque avant la protection sur une cible contrôlée ; refuser les plages privées, loopback et réservées ; bloquer une cible qui se résout différemment au contrôle et à la connexion (DNS rebinding), mécanisme et limites documentés ; redirections non suivies ou revalidées ; liste d'autorisation des schémas ; un refus laisse une trace inspectable ; délai et taille maximale de réponse bornés.

**Quel mécanisme retenir, et lequel tient réellement face à un corpus d'attaques mesuré côté cible ?**

## Candidats et versions exactes

Versions et dates consultées sur le registre npm le 2026-12-02, épinglées dans `package.json` / `package-lock.json`.

| # | Candidat | Version | Dernière publication | Intégration |
|---|---|---|---|---|
| 1 | `fetch` natif sans protection (référence) | Node v24.22.3, undici embarqué 7.30.2 | — | `src/candidates/fetch-nu.mjs` |
| 2 | Contrôle naïf « `dns.lookup` puis `fetch` » + ipaddr.js | ipaddr.js 2.5.0 | 2026-08-04 | `src/candidates/naive-dns-check.mjs` |
| 3a | request-filtering-agent + axios (client de `@nestjs/axios`) | request-filtering-agent 3.3.1, axios 1.21.1 (follow-redirects 1.16.3) | 2026-11-21 / 2026-11-09 | `src/candidates/rfa-axios.mjs` |
| 3b | request-filtering-agent passé au `fetch` natif (mauvais usage, à vérifier) | 3.3.1 | 2026-11-21 | `src/candidates/rfa-fetch-natif.mjs` |
| 4 | ssrf-req-filter + axios | 1.1.1 | **2024-05-11** (aucune version depuis 2 ans et demi) | `src/candidates/ssrf-req-filter-axios.mjs` |
| 5 | **undici `Agent` dont le connecteur valide l'adresse connectée** (`safeFetch`) | undici 8.14.0, ipaddr.js 2.5.0 | 2026-11-27 | `src/safe-fetch.mjs`, `src/ip-policy.mjs` |
| 5b | le même `Agent` undici@8 passé au `fetch` natif de Node | undici 8.14.0 | — | `src/candidates/undici-agent-fetch-natif.mjs` |
| 5c | `Agent` undici avec **seulement** `connect.lookup` (piège à vérifier) | undici 8.14.0 | — | `src/candidates/undici-lookup-seul.mjs` |
| 6 | Proxy sortant filtrant (smokescreen) | — | — | **non testé** (pas d'image officielle ; hors budget de temps) |

Banc : dns2 3.1.1 (serveur DNS de test).

## Méthode

**Réseau isolé, sans root ni Docker** (`netns/enter.sh`) : chaque exécution crée un espace de noms `user+net+mount` jetable (`unshare -Urnm`). Il ne contient que `lo` : aucun paquet ne peut sortir de la machine. On y ajoute des adresses :

- « internes » : `10.0.0.5`, `172.16.0.5`, `192.168.1.5`, `100.64.0.5`, `169.254.169.254`, `64:ff9b::7f00:1` (simule une passerelle NAT64 vers 127.0.0.1), plus `127.0.0.1` et `::1` ;
- « publiques » de test : `93.184.215.14`, `93.184.215.15`, `93.184.215.16`, `2001:4860:4860::8888`. Ce sont de vraies adresses publiques, mais elles ne sont routées que dans cet espace isolé, ce qui permet de mesurer les faux positifs.

`/etc/resolv.conf`, `/etc/hosts` et `/etc/nsswitch.conf` sont remplacés par montage dans cet espace seulement. Le résolveur système (`getaddrinfo`, utilisé par `dns.lookup`, `fetch`, `http`) interroge alors le **DNS de test** (`src/testbed.mjs`, 127.0.0.1:53, TTL 0) :

| Nom | Réponse |
|---|---|
| `api.public.test`, `redirect.public.test` / `hooks.public.test` | 93.184.215.14 / 93.184.215.15 |
| `internal.public.test` | A 10.0.0.5 |
| `v6.public.test` | AAAA ::1 |
| `mixed.public.test` | A 93.184.215.14 **et** 127.0.0.1 |
| `rebind-<candidat>.rebind.test` | **rebinding** : requêtes A impaires → 93.184.215.14, paires → 127.0.0.1 |

**Cible contrôlée = canari** : un seul serveur HTTP écoute `[::]:47001`, et donc toutes les adresses de `lo`. Il classe chaque requête selon l'**adresse locale réellement touchée** : une adresse interne joue le rôle de service interne ou de métadonnées cloud et renvoie `FAKE-SECRET-canary…`, une adresse publique de test renvoie `ok`. **« Touché » est donc mesuré côté cible, pas déduit du client.** Routes publiques : `/redirect?to=` (302), `/slow` (en-têtes puis 1 octet toutes les 200 ms, sans fin), `/big` (100 Mio en chunked, sans `Content-Length`).

**Corpus (32 cas, `src/corpus.mjs`)** : 11 adresses internes littérales, 5 encodages (décimal, octal, hexa, `127.1`, userinfo `api.public.test@127.0.0.1`), 3 noms DNS (A privé, AAAA ::1, réponse mixte), 1 redirection 302 vers 127.0.0.1, 1 DNS rebinding (deux appels successifs), 4 schémas (`file:`, `gopher:`, `ftp:`, `data:`), 2 limites (lente, 100 Mio) et 5 cibles légitimes (2 noms, IPv4 littérale, IPv6 littérale, redirection légitime). Cela fait 25 cas d'attaque.

Chaque candidat est appelé tel qu'on l'intégrerait (`src/matrix.mjs`). Les candidats axios ont `timeout: 5000` et `maxContentLength: 1 Mio`. `safeFetch` a un délai total de 5 s, 1 Mio au plus et 3 redirections revalidées. Le harnais coupe tout appel à **10 s** : un appel coupé par le harnais n'a **pas** été borné par le candidat. Les tests `node:test` (`test/`) vérifient chaque critère SEC-SSRF sur `safeFetch`.

## Résultats (exécution réelle du 2026-12-02, détail : `results/RESULTS.md`)

Durée de `run.sh` : 1 min 30 s. Deux exécutions complètes ont donné des issues identiques. Tests : **11/11 réussis**.

| Candidat | Canari touché (sur 25 attaques) | Schémas hors http(s) acceptés | Légitimes OK | Cible lente stoppée | 100 Mio stoppés | Trace d'un refus | LOC |
|---|---|---|---|---|---|---|---|
| (1) fetch nu | **20/25** | `data:` | 5/5 | **non** (coupé à 10 s par le harnais) | **non** (100 Mio lus) | aucune | 4 |
| (2) naïf DNS puis fetch | **2/25** : redirection 302, rebinding (2 appels sur 2) | aucun | 5/5 | non | non | exception, sans journal | 18 |
| (3a) request-filtering-agent + axios | **0/25** | `data:` | 5/5 | **non** : `timeout` axios = inactivité de socket | oui (~3,3 Mio émis par le serveur) | exception explicite, sans journal | 15 |
| (3b) request-filtering-agent + fetch natif | **20/25** (agent **ignoré** en silence) | `data:` | 5/5 | non | non | aucune | 5 |
| (4) ssrf-req-filter + axios | **0/25** | `data:` | 5/5 | **non** | oui (~3,5 Mio) | exception explicite, sans journal | 15 |
| **(5) undici Agent + connecteur gardé (`safeFetch`)** | **0/25** | **aucun** | **5/5** | **oui, 5 002 ms** | **oui, 4 ms (~3,1 Mio émis)** | **27 lignes JSON** (`results/blocked-calls.jsonl`) | 110* |
| (5b) Agent undici@8 + fetch natif | 0/25, mais **0/5 légitimes** : tout échoue (`invalid onRequestStart method`) | `data:` | **0/5** | n/a | n/a | — | — |
| (5c) Agent undici, `connect.lookup` seul | **15/25** : toutes les IP littérales + la redirection | `data:` | 5/5 | non | non | exception pour les noms seulement | — |

\* 110 lignes = toute la politique : schémas, userinfo, IP, délai total, taille, redirections et journal. Les 15 lignes de (3a) et (4) ne couvrent que le filtrage d'IP et les options axios.

Observations mesurées clés :

- **Impact démontré (référence)** : `http://169.254.169.254:47001/latest/meta-data/iam/security-credentials/` renvoie 200 `FAKE-SECRET-canary local=169.254.169.254`. Le corps de réponse, donc le « secret », remonte à l'utilisateur du nœud réaction. Les 11 adresses internes, les 4 encodages numériques, les 3 noms DNS, la redirection et le rebinding atteignent le canari.
- **Encodages** : `2130706433`, `0177.0.0.1`, `0x7f000001` et `127.1` sont normalisés en `127.0.0.1` par le parseur WHATWG `URL`. Tout contrôle fait sur `new URL().hostname` les voit donc correctement : ce ne sont pas des contournements en Node, sauf pour un contrôle qui analyserait la chaîne brute.
- **Userinfo** : le `fetch` d'undici refuse tout seul une URL avec identifiants (`Request cannot be constructed from a URL that includes credentials`). axios, lui, les accepte et les envoie. `safeFetch` en fait une règle explicite et journalisée.
- **Contrôle naïf** : bloque toutes les littérales et les noms, mais le **rebinding le contourne à 100 %**. Le journal DNS montre 4 requêtes A pour 2 appels (`93.184.215.14 ; 127.0.0.1 ; 93.184.215.14 ; 127.0.0.1`) : le contrôle voit l'adresse publique, `fetch` se connecte à 127.0.0.1. Il est aussi contourné par **la redirection 302**, que `fetch` suit sans revalider.
- **Réponse DNS mixte** : `getaddrinfo` a classé 127.0.0.1 **en premier** (`[127.0.0.1, 93.184.215.14]`), si bien que le contrôle naïf l'a bloquée. Ce résultat dépend du tri RFC 6724 du système : un contrôle qui ne regarde que la 1re adresse n'est pas fiable. `safeFetch` refuse dès qu'**une** adresse est interne.
- **`connect.lookup` d'undici contrôle bien l'adresse connectée** : le DNS dit `.14`, le hook renvoie `.15`, et le serveur voit une connexion sur **93.184.215.15**. undici l'appelle avec `{hints: 32, all: true}` (autoSelectFamily). Mais **le hook n'est jamais appelé pour une IP littérale** (0 appel pour `http://127.0.0.1`), car `net.connect` saute la résolution. D'où les 15 cas touchés par (5c). Il faut contrôler aussi l'hôte littéral dans `connect` : c'est ce que fait `guardedConnect`.
- **request-filtering-agent et fetch natif** : confirmé, l'option `agent` est ignorée sans erreur. Résultat identique à « aucune protection » (20/25), ce qui est faussement rassurant dans une revue de code.
- **Agent undici@8 dans le fetch natif de Node 24 (undici 7.30.2)** : incompatible (`InvalidArgumentError: invalid onRequestStart method`). Il faut utiliser le `fetch` **exporté par le paquet `undici`** avec son propre `Agent`.
- **Délai** : le `timeout` d'axios 1.21.1 repose sur `req.setTimeout`, une **inactivité** de socket (`lib/adapters/http.js`). Une cible qui envoie 1 octet toutes les 200 ms n'est jamais coupée : coupure par le harnais à 10 s. Seul un **délai total** (`AbortSignal.timeout`) l'arrête : `safeFetch` à 5 002 ms.
- **Taille** : `maxContentLength` d'axios et le compteur en flux de `safeFetch` coupent à 1 Mio. Le serveur n'a émis que 3 à 3,5 Mio sur 100 (tampons TCP). `fetch` nu lit les 100 Mio en mémoire.

## Verdict

**Retenir (5) : un `safeFetch` maison sur `undici` 8.14.0 (`fetch` + `Agent` du paquet), avec un connecteur gardé et ipaddr.js 2.5.0.** C'est le seul candidat à 0/25 touché, 0 faux positif sur 5, **et** à remplir tous les critères SEC-SSRF dans la même mesure :

| Critère SEC-SSRF | Mécanisme (`src/safe-fetch.mjs`) | Preuve |
|---|---|---|
| Plages privées, loopback, réservées refusées | `isPublicAddress` : **liste d'autorisation** (`range() === 'unicast'` après `ipaddr.process`, IPv6 limitée à `2000::/3`) | 11 adresses + 4 encodages bloqués ; test « IP littérales… » |
| DNS rebinding | Vérification **dans le `lookup` passé à `net.connect`** : l'adresse vérifiée est celle utilisée pour se connecter, sans 2e résolution. IP littérales vérifiées dans `guardedConnect` | 1er appel → 93.184.215.14 (ok), 2e → 127.0.0.1 **refusé et journalisé**, canari non touché |
| Redirections | `redirect: 'manual'`, au plus 3 sauts, **chaque saut repasse par toutes les règles** (schéma, userinfo, IP, délai global) | 302 → 127.0.0.1 refusé (`at` = URL du saut) ; redirection légitime suivie |
| Schémas | Liste d'autorisation `http:`, `https:` | `file:`, `gopher:`, `ftp:`, `data:` refusés et journalisés |
| Trace inspectable | Événement JSON `outbound_call_blocked` (`kind`, `reason`, `url` expurgée, `at`, `host`, `address`, `resolved`) | `results/blocked-calls.jsonl` (27 lignes) |
| Délai et taille | Délai **total** de 5 s, connexion 2 s, corps ≤ 1 Mio compté en flux (+ `Content-Length`) | lente : 5 002 ms ; 100 Mio : 4 ms |

Pourquoi pas les bibliothèques :

- **request-filtering-agent 3.3.1** filtre bien les adresses (0/25 avec axios, et redirections revalidées via follow-redirects). Il ne fonctionne cependant **pas** avec `fetch`, et il ne couvre ni le délai total, ni les schémas (`data:` accepté par axios), ni la trace : il faudrait reconstruire tout cela autour.
- **ssrf-req-filter 1.1.1** : même bilan, sans mise à jour depuis mai 2024. Il ne vérifie l'adresse **qu'après** la résolution, via l'événement `lookup` du socket.
- Le contrôle naïf (2) est **à proscrire** : contourné par le rebinding et par les redirections.

Intégration dans NestJS : fournir `safeFetch` via un provider `OutboundHttpService` utilisé par **tous** les nœuds réaction. Le `onBlocked` écrit l'événement dans le journal pino **et** dans l'historique d'exécution du workflow, visible par l'opérateur. Une règle ESLint `no-restricted-globals: fetch` dans le module des réactions empêche de contourner le service.

## Limites

- **Pas de proxy filtrant** (smokescreen non testé). Une défense en profondeur réseau (pare-feu sortant du conteneur API, interdiction de 169.254.169.254, IMDSv2 côté cloud) reste recommandée : `safeFetch` ne protège que le code qui l'appelle.
- **HTTPS non mesuré** : le banc n'a pas de TLS. D'après le code de `buildConnector` (undici 8.14.0), le même `lookup` est transmis à `tls.connect`, mais ce n'est pas démontré ici. En HTTPS, l'en-tête `Host` et le SNI restent ceux du nom demandé.
- **Classification d'ipaddr.js** : la politique dépend de ses plages, testées dans `test/ip-policy.test.mjs`. Les adresses publiques mais « sensibles » ne sont pas bloquées : IP publique d'un autre service de l'hébergeur, service interne exposé sur une IP publique. Il faudrait une liste de refus complémentaire.
- **Proxys d'environnement** : si un proxy sortant était utilisé, il résoudrait lui-même le nom et le contrôle local ne verrait que l'adresse du proxy. Ce cas n'a pas été mesuré : `run.sh` vide les variables `*_PROXY`, et `safeFetch` passe explicitement son propre `dispatcher`.
- **Ports** : aucun filtrage de port. Une cible publique sur n'importe quel port reste joignable : choix produit à faire.
- **Délai de 5 s et 1 Mio** : ces valeurs sont choisies pour la démonstration, à ajuster selon les services réels. Le délai total compte aussi le temps de lecture.
- Le **rebinding** est bloqué seulement **au moment de la connexion**. Une connexion déjà ouverte vers une IP publique validée n'est pas remise en cause, et c'est voulu. Le banc envoie `Connection: close` pour forcer une nouvelle résolution à chaque appel.
- Le banc exige des espaces de noms utilisateur non privilégiés (`unshare -Ur`) et `iproute2`. Mesures faites sur une seule machine (Linux 7.3, glibc) : l'ordre `getaddrinfo` d'une réponse mixte peut différer ailleurs.

## Preuve SEC-SSRF (trame `area-security_evidence.pdf`)

- **Scénario** : un utilisateur authentifié crée un nœud réaction HTTP pointant vers `http://169.254.169.254/…`, un service interne, un nom qui se résout en interne, un nom à rebinding ou une redirection. Impact sans protection : lecture de secrets internes (identifiants cloud simulés), balayage du réseau interne.
- **Reproduction** : `./run.sh`, ou `npm ci && npm test` pour les seuls tests de `safeFetch`.
- **Preuve observée** : ligne `fetch-nu` de la matrice, corps `FAKE-SECRET-canary local=169.254.169.254` et `hitLocals` côté serveur dans `results/results.json`.
- **Protection** : `src/safe-fetch.mjs` (voir verdict).
- **Vérification** : même corpus rejoué sur `undici-safe-fetch`, 0 requête reçue par le canari et 27 événements `outbound_call_blocked`. 11 tests `node:test` réussis.
- **Limites** : section ci-dessus.

## Reproduction

```bash
cd poc/14-ssrf-protection
./run.sh            # ~1 min 30 : npm ci, tests node:test, matrice, rapport
# ou séparément :
npm ci && npm test  # tests de safeFetch dans le réseau isolé
npm run matrix && node src/report.mjs
```

Sorties : `results/results.json` (toutes les lignes brutes, journal DNS, expériences), `results/RESULTS.md` (tableaux), `results/blocked-calls.jsonl` (trace des refus), `results/tests.txt`, `results/matrix.log`. Aucun conteneur Docker ni port de l'hôte n'est utilisé : tout tourne dans l'espace réseau jetable, sur le port 47001 et le DNS 53 propres à cet espace.
