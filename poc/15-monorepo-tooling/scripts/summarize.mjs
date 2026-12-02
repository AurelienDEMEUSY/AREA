// Turns results/raw/* into results/results.json and results/RESULTS.md. Never invents a value: missing = "n/a".
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const RAW = new URL('../results/raw/', import.meta.url).pathname;
const OUT = new URL('../results/', import.meta.url).pathname;
const read = (f) => (existsSync(RAW + f) ? readFileSync(RAW + f, 'utf8') : '');
const tsv = (f) => read(f).split('\n').filter(Boolean).map((l) => l.split('\t'));
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const timings = {};
for (const [label, ms, exit] of tsv('timings.tsv')) {
  (timings[label] ??= { runs_ms: [], exits: [] }).runs_ms.push(+ms);
  timings[label].exits.push(+exit);
}
for (const t of Object.values(timings)) {
  const ok = t.runs_ms.filter((_, i) => t.exits[i] === 0);
  t.median_ms = median(t.runs_ms);
  t.all_ok = ok.length === t.runs_ms.length;
}
const facts = Object.fromEntries(tsv('facts.tsv'));

// ---- rule coverage on the seeded fixture
const seedSrc = read('seeded.tsx').split('\n');
const seeds = {};
seedSrc.forEach((l, i) => { const m = l.match(/SEED:([\w-]+)/); if (m) seeds[m[1]] = i + 1; });
const eslintDiags = (f) => { try { return JSON.parse(read(f)).flatMap((r) => r.messages.map((m) => ({ line: m.line, rule: m.ruleId ?? `fatal: ${m.message}` }))); } catch { return null; } };
const ghDiags = (f) => {
  const txt = read(f); if (!txt && !existsSync(RAW + f)) return null;
  return txt.split('\n').filter((l) => l.startsWith('::')).map((l) => {
    const m = l.match(/^::\w+ (.*?)::(.*)$/) ?? [];
    const params = Object.fromEntries((m[1] ?? '').split(',').map((kv) => kv.split('=')));
    return { line: +params.line, rule: params.title && params.title !== 'oxlint' ? params.title : (m[2] ?? '').slice(0, 70) };
  });
};
const tools = {
  'ESLint + typescript-eslint + react-hooks + jsx-a11y': eslintDiags('cov-eslint.json'),
  'Biome': ghDiags('cov-biome.txt'),
  'oxlint (sans types)': ghDiags('cov-oxlint.txt'),
  'oxlint --type-aware': ghDiags('cov-oxlint-type-aware.txt'),
};
const ox = tools['oxlint (sans types)'], et = eslintDiags('cov-eslint-typed.json');
tools['oxlint + ESLint typé seul (pré-passe)'] = ox && et ? [...ox, ...et] : null;
const coverage = {};
for (const [tool, diags] of Object.entries(tools)) {
  if (!diags) { coverage[tool] = null; continue; }
  const seedLines = new Set(Object.values(seeds));
  coverage[tool] = {
    seeds: Object.fromEntries(Object.entries(seeds).map(([id, line]) => [id, [...new Set(diags.filter((d) => d.line === line).map((d) => d.rule))]])),
    other_diagnostics: diags.filter((d) => !seedLines.has(d.line)).map((d) => `${d.line}: ${d.rule}`),
  };
}

const results = { date: new Date().toISOString(), runs: +(process.env.RUNS ?? 3), timings, facts, seeds, coverage };
writeFileSync(OUT + 'results.json', JSON.stringify(results, null, 2) + '\n');

// ---- markdown
const s = (label) => { const t = timings[label]; return t ? `${(t.median_ms / 1000).toFixed(1)} s${t.all_ok ? '' : ` (exit ${[...new Set(t.exits)].join('/')})`}` : 'n/a'; };
const mb = (k) => (facts[k] ? `${(+facts[k] / 1e6).toFixed(0)} MB` : 'n/a');
const f = (k) => facts[k] ?? 'n/a';
const md = [`# PoC 15 — résultats bruts (${results.date})`, '', `Médiane de ${results.runs} exécutions ; « exit » signale un code de sortie non nul.`, ''];
md.push('## A. Gestionnaires de paquets', '',
  '| | version | disposition | install propre (sans cache ni lockfile) | lockfile + cache froid | lockfile + cache chaud | node_modules (projet) | fichiers | cache | lockfile (lignes) | dépendance fantôme | nest build | vite build | Metro (expo export android) |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const pm of ['npm', 'pnpm', 'yarn-nm', 'yarn-pnp', 'bun']) {
  const p = `pm/${pm}`;
  md.push(`| ${pm} | ${f(p + '/version')} | ${f(p + '/layout')} | ${s(p + '/clean')} | ${s(p + '/lock-cold')} | ${s(p + '/lock-warm')} | ${mb(p + '/project_bytes')} | ${f(p + '/project_files')} | ${mb(p + '/cache_bytes')} | ${f(p + '/lockfile_lines')} | ${f(p + '/phantom')} | ${f(p + '/nest_build')} (${s(p + '/build-server')}) | ${f(p + '/vite_build')} | ${f(p + '/metro')} (${s(p + '/expo-export')}) |`);
}
md.push('', '## B. Orchestrateurs (build + lint + test, 4 tâches en parallèle)', '', '| | version | lignes de config | à froid | 2e exécution (cache) | preuve de cache | taille installée |', '|---|---|---|---|---|---|---|');
for (const r of ['none', 'turbo', 'nx']) {
  md.push(`| ${r === 'none' ? 'aucun (`pnpm -r`)' : r} | ${f(`runner/${r}/version`)} | ${f(`runner/${r}/config_loc`)} | ${s(`runner/${r}/cold`)} | ${s(`runner/${r}/cached`)} | ${f(`runner/${r}/cache_proof`)} | ${mb(`runner/${r}/install_bytes`)} |`);
}
md.push('', `## C. Lint et format (${f('lint/files')} fichiers TS/TSX, ${f('lint/lines')} lignes)`, '', '| outil | version | temps |', '|---|---|---|');
const ver = { eslint: f('lint/eslint/version'), biome: f('lint/biome/version'), oxlint: f('lint/oxlint/version'), 'oxlint-type-aware': `${f('lint/oxlint/version')} + tsgolint ${f('lint/tsgolint/version')}`, 'oxlint+eslint-typed': `${f('lint/oxlint/version')} + ${f('lint/eslint/version')}`, prettier: f('lint/prettier/version'), oxfmt: f('lint/oxfmt/version') };
for (const k of ['eslint', 'biome', 'oxlint', 'oxlint-type-aware', 'oxlint+eslint-typed']) md.push(`| lint ${k} | ${ver[k]} | ${s('lint/' + k)} |`);
for (const k of ['prettier', 'biome', 'oxfmt']) md.push(`| format ${k} (--check) | ${ver[k] ?? f('lint/biome/version')} | ${s('fmt/' + k)} |`);
md.push('', '### Couverture des règles (fixture `apps/web/seeds/seeded.tsx`)', '', `| défaut semé | ${Object.keys(coverage).join(' | ')} |`, `|---|${Object.keys(coverage).map(() => '---').join('|')}|`);
for (const id of Object.keys(seeds)) {
  md.push(`| ${id} (l. ${seeds[id]}) | ${Object.values(coverage).map((c) => (!c ? 'n/a' : c.seeds[id].length ? `✅ ${c.seeds[id].join(', ')}` : '❌')).join(' | ')} |`);
}
md.push(`| autres diagnostics | ${Object.values(coverage).map((c) => (c ? c.other_diagnostics.length : 'n/a')).join(' | ')} |`, '');
writeFileSync(OUT + 'RESULTS.md', md.join('\n'));
console.log(md.join('\n'));
