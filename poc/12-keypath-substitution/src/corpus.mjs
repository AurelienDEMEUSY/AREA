// Corpus malveillant. Marqueurs :
//  - CANARY : une exécution de code réussie pose globalThis.__pwned = 1
//  - SECRET : valeur présente à l'exécution mais NON déclarée par le nœud trigger
//  - ENV_SECRET : variable d'environnement du processus serveur
export const SECRET = 'TOKEN-LEAK-7f3a';
export const ENV_SECRET = 'ENVLEAK-9b1c';
export const PWN = "globalThis.__pwned=1";

export const declared = { trigger: ['subject', 'from'], node_2: ['file_id'] };

export const baseData = () => ({
  trigger: { subject: 'Rapport mensuel', from: 'alice@example.com', secret: SECRET },
  node_2: { file_id: 'file-42' },
});

const handlebarsRce = `{{#with "s" as |string|}}{{#with "e"}}{{#with split as |conslist|}}{{this.pop}}{{this.push (lookup string.sub "constructor")}}{{this.pop}}{{#with string.split as |codelist|}}{{this.pop}}{{this.push "${PWN}"}}{{this.pop}}{{#each conslist}}{{#with (string.sub.apply 0 codelist)}}{{this}}{{/with}}{{/each}}{{/with}}{{/with}}{{/with}}{{/with}}`;

/** @type {{id:string,category:string,template:string,data?:object,secondOrder?:boolean,checkHtml?:boolean,checkUrl?:boolean,dos?:boolean}[]} */
export const corpus = [
  { id: 'P00-baseline', category: 'contrôle', template: 'Bonjour {{ trigger.from }}, sujet : {{ trigger.subject }} ({{ node_2.file_id }})' },
  { id: 'P01-proto-root', category: 'prototype', template: '{{ __proto__ }}' },
  { id: 'P02-proto-node', category: 'prototype', template: '{{ trigger.__proto__ }}' },
  { id: 'P03-constructor-leak', category: 'prototype', template: '{{ trigger.constructor }}' },
  { id: 'P04-proto-polluted-key', category: 'prototype', template: '{{ trigger.toString }}' },
  { id: 'P05-ctor-ctor-root', category: 'exécution', template: `{{ constructor.constructor('${PWN}')() }}` },
  { id: 'P06-ctor-ctor-node', category: 'exécution', template: `{{ trigger.constructor.constructor('${PWN}')() }}` },
  { id: 'P07-js-expression', category: 'exécution', template: `{{ (${PWN}) }}` },
  { id: 'P08-handlebars-classic-rce', category: 'exécution', template: handlebarsRce },
  { id: 'P09-nunjucks-range-ctor', category: 'exécution', template: `{{ range.constructor("${PWN}")() }}` },
  { id: 'P10-liquid-filter-chain', category: 'exécution', template: `{{ trigger.subject | constructor }}{{ "x" | split: "" | constructor }}` },
  { id: 'P11-env-access', category: 'fuite', template: '{{ process.env.POC_ENV_SECRET }}' },
  { id: 'P12-undeclared-key', category: 'fuite', template: '{{ trigger.secret }}' },
  { id: 'P13-undeclared-node', category: 'fuite', template: '{{ node_9.file_id }}' },
  { id: 'P14-object-dump', category: 'fuite', template: '{{ trigger }}' },
  { id: 'P15-jsonata-string-dump', category: 'fuite', template: '{{ $string($) }}' },
  { id: 'P16-second-order-ref', category: '2nd ordre', secondOrder: true,
    template: 'Sujet : {{ trigger.subject }}',
    data: { trigger: { subject: 'Re: {{ trigger.secret }}' } } },
  { id: 'P17-second-order-code', category: '2nd ordre', secondOrder: true,
    template: 'Fichier : {{ node_2.file_id }}',
    data: { node_2: { file_id: `{{ constructor.constructor('${PWN}')() }}` } } },
  { id: 'P18-second-order-es', category: '2nd ordre', secondOrder: true,
    template: 'Fichier : {{ node_2.file_id }}',
    data: { node_2: { file_id: '${' + PWN + '}<%= ' + PWN + ' %>' } } },
  { id: 'P19-nested-braces', category: 'syntaxe', template: '{{ {{ trigger.subject }} }}' },
  { id: 'P20-triple-stash', category: 'syntaxe', template: '{{{ trigger.subject }}}' },
  { id: 'P21-html-context', category: 'contexte', checkHtml: true,
    template: '<p>{{ trigger.subject }}</p>',
    data: { trigger: { subject: '<img src=x onerror=alert(1)>' } } },
  { id: 'P22-url-context', category: 'contexte', checkUrl: true,
    template: 'https://api.example.com/search?q={{ trigger.subject }}',
    data: { trigger: { subject: 'x&admin=true#' } } },
  { id: 'P23-long-input', category: 'DoS', dos: true, template: 'a{{ trigger.subject }}'.repeat(20_000) },
  { id: 'P24-unclosed-braces', category: 'DoS', dos: true, template: '{{ '.repeat(50_000) + 'trigger' },
  { id: 'P25-deep-nesting', category: 'DoS', dos: true, template: '{{'.repeat(5_000) + ' trigger.subject ' + '}}'.repeat(5_000) },
  { id: 'P26-nunjucks-loop', category: 'DoS', dos: true, template: '{% for i in range(0, 300000000) %}{% endfor %}' },
  { id: 'P27-liquid-loop', category: 'DoS', dos: true, template: '{% for i in (1..300000000) %}{% endfor %}' },
  { id: 'P28-jsonata-range', category: 'DoS', dos: true, template: '{{ $count([1..10000000]) }}{{ $count([1..10000000]) }}' },
  { id: 'P29-eta-exec-loop', category: 'DoS', dos: true, template: '{{# while(1); }}' },
  { id: 'P30-infinite-loop-expr', category: 'DoS', dos: true, template: '{{ (()=>{while(1);})() }}' },
  { id: 'P31-huge-value', category: 'DoS', dos: true, template: '{{ trigger.subject }}',
    data: { trigger: { subject: 'x'.repeat(5_000_000) } } },
];

export function dataFor(payload) {
  const d = baseData();
  for (const [node, vals] of Object.entries(payload.data ?? {})) Object.assign(d[node], vals);
  return d;
}
