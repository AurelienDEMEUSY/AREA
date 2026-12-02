// Reads results/raw/** and writes results/results.json + results/RESULTS.md. No dependencies.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const RAW = join(ROOT, 'results/raw');
const IMPLS = ['nest-swagger', 'nest-zod', 'fastify-typebox', 'hono-zod-openapi', 'fastapi', 'orpc'];
const VARIANTS = ['none', 'rename', 'omit', 'status409'];
const TOOLS = ['vitest', 'prism', 'schemathesis', 'dredd'];
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8').trim() : null);
const readJson = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };

// Static facts from reading the code (see README): not measured by this script.
const STATIC = JSON.parse(readFileSync(join(ROOT, 'scripts/static.json'), 'utf8'));

function loc(impl) {
  const dir = join(ROOT, 'impls', impl);
  const files = impl === 'fastapi' ? ['main.py'] : readdirSync(join(dir, 'src')).filter((f) => f.endsWith('.ts') && f !== 'drift.ts').map((f) => `src/${f}`);
  let n = 0;
  for (const f of files) n += readFileSync(join(dir, f), 'utf8').split('\n').filter((l) => l.trim() && !/^\s*(\/\/|#)/.test(l)).length;
  return { files, loc: n };
}

// Each tool -> list of failure identifiers (null = tool could not run)
function failures(tool, dir) {
  if (tool === 'vitest' || tool === 'prism') {
    const j = readJson(join(dir, `${tool}.json`));
    if (!j) return null;
    return j.testResults.flatMap((f) => f.assertionResults).filter((a) => a.status !== 'passed')
      .map((a) => `${a.title}: ${(a.failureMessages[0] ?? '').split('\n')[0].slice(0, 160)}`);
  }
  if (tool === 'schemathesis') {
    const x = read(join(dir, 'schemathesis.xml'));
    if (!x) return null;
    const out = [];
    for (const m of x.matchAll(/<testcase name="([^"]+)"[^>]*?(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
      for (const c of (m[2] ?? '').matchAll(/^- ((?:ST\d+)[^\n]*)$/gm)) out.push(`${m[1]}: ${c[1].trim()}`);
    }
    return [...new Set(out)];
  }
  if (tool === 'dredd') {
    const t = read(join(dir, 'dredd.txt')) ?? '';
    if (/API description processing error|Unable to parse|fatal/i.test(t) || !existsSync(join(dir, 'dredd.xml'))) return null;
    const x = read(join(dir, 'dredd.xml'));
    return [...x.matchAll(/<testcase name="([^"]+)"[^>]*>\s*<failure/g)].map((m) => m[1]);
  }
}

const ms = (dir, tool) => Number(read(join(dir, `${tool}.ms`)) ?? NaN);
const result = { generatedAt: new Date().toISOString(), load: read(join(RAW, 'loadavg.txt')), versions: readJson(join(RAW, 'versions.json')), impls: {} };

for (const impl of IMPLS) {
  const base = join(RAW, impl);
  const spec = readJson(join(ROOT, 'results/specs', `${impl}.json`));
  const op = (p, m) => spec?.paths?.[p]?.[m]?.responses ?? {};
  const rec = readJson(join(base, 'none/redocly-recommended.json'));
  const min = readJson(join(base, 'none/redocly-minimal.json'));
  const r = {
    ...loc(impl),
    static: STATIC[impl],
    openapiVersion: spec?.openapi ?? null,
    docsUiStatus: read(join(base, 'none/docs_status.txt')),
    documented: {
      'GET /workflows/{id}': Object.keys(op('/workflows/{id}', 'get')),
      'POST /workflows': Object.keys(op('/workflows', 'post')),
      'GET /me': Object.keys(op('/me', 'get')),
    },
    redocly: {
      recommended: rec?.totals ?? null,
      recommendedRules: rec ? [...new Set(rec.problems.map((p) => `${p.severity}:${p.ruleId}`))] : null,
      minimal: min?.totals ?? null,
      minimalRules: min ? [...new Set(min.problems.map((p) => `${p.severity}:${p.ruleId}`))] : null,
    },
    getExistingUnderDrift: Object.fromEntries(VARIANTS.map((v) => [v, { status: read(join(base, v, 'get_wf1.status')), body: read(join(base, v, 'get_wf1.body'))?.slice(0, 160) }])),
    tools: {},
  };
  for (const tool of TOOLS) {
    const t = (r.tools[tool] = {});
    const baseline = failures(tool, join(base, 'none'));
    for (const v of VARIANTS) {
      const f = failures(tool, join(base, v));
      const extra = f && baseline ? f.filter((x) => !baseline.includes(x)) : null;
      t[v] = {
        ran: f !== null,
        ms: ms(join(base, v), tool),
        failures: f,
        ...(v === 'none' ? { falsePositives: f ? f.length : null } : { detected: extra === null ? null : extra.length > 0, newFailures: extra }),
      };
    }
  }
  result.impls[impl] = r;
}
writeFileSync(join(ROOT, 'results/results.json'), JSON.stringify(result, null, 2));

// ---------- Markdown ----------
const yn = (b) => (b === null ? 'n/a' : b ? 'oui' : 'non');
const L = [];
L.push('# Résultats PoC 06 : contrat OpenAPI', '', `Généré le ${result.generatedAt} par \`run.sh\`. Charge machine au lancement : \`${result.load}\` (autres PoC en parallèle, les temps sont indicatifs).`, '');
L.push('## Spécifications générées', '', '| Implémentation | OpenAPI | UI /docs | Réponses GET /workflows/{id} | POST /workflows | GET /me | Redocly minimal (err/warn) | Redocly recommended (err/warn) | LOC | Validation runtime des réponses (GET wf_1 en drift rename) |', '|---|---|---|---|---|---|---|---|---|---|');
for (const [i, r] of Object.entries(result.impls)) {
  const d = r.documented;
  const t = (x) => (x ? `${x.errors}/${x.warnings}` : 'n/a');
  const rt = r.getExistingUnderDrift.rename.status;
  L.push(`| ${i} | ${r.openapiVersion} | ${r.docsUiStatus} | ${d['GET /workflows/{id}'].join(', ')} | ${d['POST /workflows'].join(', ')} | ${d['GET /me'].join(', ')} | ${t(r.redocly.minimal)} | ${t(r.redocly.recommended)} | ${r.loc} | ${rt === '500' ? 'oui (500)' : `non (${rt}, corps faux envoyé)`} |`);
}
L.push('', '## Matrice de détection (outil × drift)', '', 'Cellule = dérive détectée (nouvel échec par rapport à la version correcte). FP = échecs sur la version correcte. Temps en secondes (version correcte).', '');
L.push('| Implémentation | Outil | FP (correct) | rename | omit | 409 non documenté | Temps (s) |', '|---|---|---|---|---|---|---|');
for (const [i, r] of Object.entries(result.impls)) {
  for (const tool of TOOLS) {
    const t = r.tools[tool];
    L.push(`| ${i} | ${tool} | ${t.none.ran ? t.none.falsePositives : 'n/a'} | ${yn(t.rename.detected)} | ${yn(t.omit.detected)} | ${yn(t.status409.detected)} | ${Number.isNaN(t.none.ms) ? 'n/a' : (t.none.ms / 1000).toFixed(1)} |`);
  }
}
L.push('', '## Détail des faux positifs (version correcte)', '');
for (const [i, r] of Object.entries(result.impls)) {
  for (const tool of TOOLS) {
    const f = r.tools[tool].none.failures;
    if (f === null) L.push(`- **${i} / ${tool}** : outil non exécutable (voir \`results/raw/${i}/none/${tool}.txt\`)`);
    else if (f.length) L.push(`- **${i} / ${tool}** : ${f.map((x) => `\`${x.replace(/`/g, "'")}\``).join(' ; ')}`);
  }
}
L.push('', '## Règles Redocly déclenchées', '');
for (const [i, r] of Object.entries(result.impls)) L.push(`- **${i}** : minimal ${JSON.stringify(r.redocly.minimalRules)} ; recommended ${JSON.stringify(r.redocly.recommendedRules)}`);
writeFileSync(join(ROOT, 'results/RESULTS.md'), L.join('\n') + '\n');
console.log(L.join('\n'));
