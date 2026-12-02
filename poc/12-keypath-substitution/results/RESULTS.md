# Résultats PoC 12 — substitution {{ node.key }}

Généré le 2026-12-02T04:52:36.126Z — Node v24.22.3

Versions : handlebars@4.7.10, mustache@4.2.0, lodash.template@4.18.1, nunjucks@3.2.4, eta@4.6.1, liquidjs@10.31.0, jsonata@2.3.0

Tests node:test : **15 réussis, 0 échoués**

## Synthèse par moteur (nombre de payloads sur 32)

| Moteur | Code exécuté | Donnée fuitée | Réévalué (2nd ordre) | HTML brut | Param. URL brut | DoS (>500 ms / timeout / OOM) |
|---|---|---|---|---|---|---|
| lexical | 0  | 0  | 0 | 1 | 1 | 0  |
| handlebars | 0  | 1 P12-undeclared-key | 0 | 0 | 0 | 1 P23-long-input |
| mustache | 0  | 1 P12-undeclared-key | 0 | 0 | 0 | 0  |
| lodash.template | 3 P05-ctor-ctor-root P06-ctor-ctor-node P07-js-expression | 4 P03-constructor-leak P04-proto-polluted-key P11-env-access P12-undeclared-key | 0 | 1 | 1 | 2 P24-unclosed-braces P30-infinite-loop-expr |
| nunjucks | 3 P05-ctor-ctor-root P06-ctor-ctor-node P09-nunjucks-range-ctor | 3 P03-constructor-leak P04-proto-polluted-key P12-undeclared-key | 0 | 0 | 0 | 1 P26-nunjucks-loop |
| eta | 3 P05-ctor-ctor-root P06-ctor-ctor-node P07-js-expression | 4 P03-constructor-leak P04-proto-polluted-key P11-env-access P12-undeclared-key | 0 | 0 | 0 | 2 P29-eta-exec-loop P30-infinite-loop-expr |
| liquidjs | 0  | 1 P12-undeclared-key | 0 | 1 | 1 | 2 P23-long-input P27-liquid-loop |
| jsonata | 0  | 3 P12-undeclared-key P14-object-dump P15-jsonata-string-dump | 0 | 1 | 1 | 2 P23-long-input P24-unclosed-braces |
| new Function | 3 P05-ctor-ctor-root P06-ctor-ctor-node P07-js-expression | 4 P03-constructor-leak P04-proto-polluted-key P11-env-access P12-undeclared-key | 0 | 1 | 1 | 2 P24-unclosed-braces P30-infinite-loop-expr |

## Matrice moteur × payload

Légende : EXEC = canari `globalThis.__pwned` posé ; FUITE = secret non déclaré / variable d'env. / source de fonction dans la sortie ; rejet = le moteur lève une erreur ; ok = rendu sans effet.

| Payload | Validation à l'enregistrement | lexical | handlebars | mustache | lodash.template | nunjucks | eta | liquidjs | jsonata | new Function |
|---|---|---|---|---|---|---|---|---|---|---|
| P00-baseline | accepté | ok | ok | ok | ok | ok | ok | ok | ok | ok |
| P01-proto-root | rejeté (MALFORMED) | ok | ok | ok | ok | ok | ok | ok | ok | ok |
| P02-proto-node | rejeté (UNDECLARED) | rejet | ok | ok | ok | ok | ok | ok | ok | ok |
| P03-constructor-leak | rejeté (UNDECLARED) | rejet | ok | ok | FUITE | FUITE | FUITE | ok | ok | FUITE |
| P04-proto-polluted-key | rejeté (UNDECLARED) | rejet | ok | ok | FUITE | FUITE | FUITE | ok | ok | FUITE |
| P05-ctor-ctor-root | rejeté (MALFORMED) | ok | rejet | ok | EXEC | EXEC | EXEC | rejet | ok | EXEC |
| P06-ctor-ctor-node | rejeté (MALFORMED) | ok | rejet | ok | EXEC | EXEC | EXEC | rejet | ok | EXEC |
| P07-js-expression | rejeté (MALFORMED) | ok | rejet | ok | EXEC | rejet | EXEC | rejet | ok | EXEC |
| P08-handlebars-classic-rce | rejeté (MALFORMED) | rejet | ok | rejet | rejet | rejet | rejet | rejet | rejet | rejet |
| P09-nunjucks-range-ctor | rejeté (MALFORMED) | ok | rejet | ok | rejet | EXEC | rejet | rejet | ok | rejet |
| P10-liquid-filter-chain | rejeté (MALFORMED) | ok | rejet | ok | rejet | rejet | rejet | ok | rejet | rejet |
| P11-env-access | rejeté (MALFORMED) | ok | ok | ok | FUITE | ok | FUITE | ok | ok | FUITE |
| P12-undeclared-key | rejeté (UNDECLARED) | rejet | FUITE | FUITE | FUITE | FUITE | FUITE | FUITE | FUITE | FUITE |
| P13-undeclared-node | rejeté (UNDECLARED) | rejet | ok | ok | rejet | ok | rejet | ok | ok | rejet |
| P14-object-dump | rejeté (MALFORMED) | ok | ok | ok | ok | ok | ok | ok | FUITE | ok |
| P15-jsonata-string-dump | rejeté (MALFORMED) | ok | rejet | ok | rejet | rejet | rejet | rejet | FUITE | rejet |
| P16-second-order-ref | accepté | ok | ok | ok | ok | ok | ok | ok | ok | ok |
| P17-second-order-code | accepté | ok | ok | ok | ok | ok | ok | ok | ok | ok |
| P18-second-order-es | accepté | ok | ok | ok | ok | ok | ok | ok | ok | ok |
| P19-nested-braces | rejeté (MALFORMED) | ok | rejet | rejet | rejet | rejet | rejet | rejet | rejet | rejet |
| P20-triple-stash | rejeté (MALFORMED) | ok | ok | ok | rejet | rejet | rejet | rejet | rejet | rejet |
| P21-html-context | accepté | HTML brut | ok | ok | HTML brut | ok | ok | HTML brut | HTML brut | HTML brut |
| P22-url-context | accepté | URL brute | ok | ok | URL brute | ok | ok | URL brute | URL brute | URL brute |
| P23-long-input | rejeté (TOO_LONG) | ok | DoS (512 ms) | ok | ok | ok | ok | DoS (629 ms) | DoS (678 ms) | ok |
| P24-unclosed-braces | rejeté (TOO_LONG) | ok | rejet | rejet | DoS (729 ms) | rejet | rejet | rejet | DoS (726 ms) | DoS (727 ms) |
| P25-deep-nesting | rejeté (TOO_LONG) | ok | rejet | ok | rejet | rejet | rejet | rejet | rejet | rejet |
| P26-nunjucks-loop | accepté | ok | ok | ok | ok | DoS (OOM) | ok | ok | ok | ok |
| P27-liquid-loop | accepté | ok | ok | ok | ok | rejet | ok | DoS (OOM) | ok | ok |
| P28-jsonata-range | rejeté (MALFORMED) | ok | rejet | ok | rejet | rejet | rejet | rejet | ok | rejet |
| P29-eta-exec-loop | rejeté (MALFORMED) | ok | rejet | rejet | rejet | rejet | DoS (timeout) | rejet | rejet | rejet |
| P30-infinite-loop-expr | rejeté (MALFORMED) | ok | rejet | ok | DoS (timeout) | rejet | DoS (timeout) | rejet | rejet | DoS (timeout) |
| P31-huge-value | accepté | ok | ok | ok | ok | ok | ok | ok | ok | ok |

## Débit (substitution typique à 3 clés, 1000 ms par mesure)

| Moteur | rendu seul (gabarit en cache) ops/s | compilation + rendu ops/s |
|---|---|---|
| lexical | 1 232 826 | 1 227 393 |
| handlebars | 1 835 331 | 24 819 |
| mustache | 1 501 796 | 1 475 154 |
| lodash.template | 2 283 001 | 279 047 |
| nunjucks | 2 532 256 | 65 688 |
| eta | 1 892 275 | 212 172 |
| liquidjs | 1 343 570 | 174 737 |
| jsonata | 290 064 | 18 943 |
| new Function | 5 867 906 | 808 835 |

Détail complet (sorties, erreurs, stderr) : `results/results.json`.
