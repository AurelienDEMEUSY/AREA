// Builds each builder, runs a11y.mjs on it, writes ../results/results.json + RESULTS.md (pass/fail matrix).
import { execSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'results');
mkdirSync(OUT, { recursive: true });
const B = {
  reactflow: { port: 45021, label: 'React Flow', main: '@xyflow/react' },
  svelteflow: { port: 45022, label: 'Svelte Flow', main: '@xyflow/svelte' },
  vueflow: { port: 45023, label: 'Vue Flow', main: '@vue-flow/core' },
  rete: { port: 45024, label: 'Rete.js v2 (React render)', main: 'rete' },
  list: { port: 45025, label: 'Liste d’étapes React + React Aria', main: 'react-aria-components' },
};
const sh = (cmd, cwd) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const res = [];
for (const [name, b] of Object.entries(B)) {
  const dir = join(ROOT, 'apps', name);
  const r = { name, label: b.label };
  console.error(`== ${name}`);
  try {
    sh('npm ci --no-audit --no-fund --loglevel=error', dir);
    sh('npm run build --silent', dir);
    r.version = JSON.parse(readFileSync(join(dir, 'node_modules', b.main, 'package.json'))).version;
    r.versions = Object.fromEntries(Object.keys(JSON.parse(readFileSync(join(dir, 'package.json'))).dependencies).map((p) => [p, JSON.parse(readFileSync(join(dir, 'node_modules', p, 'package.json'))).version]));
    const js = walk(join(dir, 'dist')).filter((f) => f.endsWith('.js'));
    r.jsGzipKB = +(js.reduce((a, f) => a + gzipSync(readFileSync(f), { level: 9 }).length, 0) / 1024).toFixed(1);
    const srv = spawn('node', [join(ROOT, 'bench/serve.mjs'), join(dir, 'dist'), String(b.port)], { stdio: 'ignore' });
    await new Promise((ok) => setTimeout(ok, 500));
    try { sh(`node a11y.mjs ${name} http://127.0.0.1:${b.port}/ ${OUT}`, join(ROOT, 'bench')); } finally { srv.kill(); }
    Object.assign(r, JSON.parse(readFileSync(join(OUT, `${name}.json`))));
  } catch (e) { r.error = String(e.stderr ?? e.message).slice(0, 2000); }
  res.push(r);
}
const meta = { date: new Date().toISOString(), node: process.version, playwright: JSON.parse(readFileSync(join(ROOT, 'bench/node_modules/playwright/package.json'))).version, axe: JSON.parse(readFileSync(join(ROOT, 'bench/node_modules/axe-core/package.json'))).version };
writeFileSync(join(OUT, 'results.json'), JSON.stringify({ meta, builders: res }, null, 2));

const pf = (x) => (x === true ? 'PASS' : x === false ? 'FAIL' : 'n/a');
const name = (n) => (n?.found ? `${n.axRole} « ${n.axName || '(vide)'} »` : 'n/a');
let md = `# Résultats PoC 09 — accessibilité des builders\n\n${meta.date} — Node ${meta.node}, Playwright ${meta.playwright}, axe-core ${meta.axe} (tags wcag2a/aa, wcag21a/aa, wcag22aa), Chromium headless.\n\n`;
md += '## Matrice pass/fail\n\n| Builder | version | (a) axe violations (impact) | axe « à vérifier » | (b) ajout clavier | (b) connexion clavier | nœuds / poignées / arêtes focusables | (c) connexion clic-clic (sans glisser) | (c) connexion par glisser | (c) glisser obligatoire ? | JS gzip (KiB) |\n|---|---|---|---|---|---|---|---|---|---|---|\n';
for (const r of res) {
  if (r.error) { md += `| ${r.label} | ÉCHEC : ${r.error.split('\n')[0]} |||||||||\n`; continue; }
  const k = r.keyboard, p = r.pointer;
  md += `| ${r.label} | ${r.version} | ${r.axe.nodes} ${r.axe.rules.length ? '(' + r.axe.rules.join(', ') + ' : ' + JSON.stringify(r.axe.byImpact) + ')' : ''} | ${r.axe.incompleteNodes} ${r.axe.incompleteRules.join(', ')} | ${pf(k.addNode)} | ${pf(k.connect)} | ${k.focusableNodes} / ${k.focusableHandles} / ${k.focusableEdges} | ${pf(p.clickToConnect)} | ${pf(p.dragToConnect)} | ${p.dragRequired ? 'OUI' : 'non'} | ${r.jsGzipKB} |\n`;
}
md += '\n## (d) Noms accessibles calculés (arbre AX Chromium)\n\n| Builder | nœud | poignée source | poignée cible | arête |\n|---|---|---|---|---|\n';
for (const r of res.filter((x) => !x.error)) {
  const n = r.names;
  md += r.name === 'list'
    ? `| ${r.label} | étape : ${name(n.step)} ; branche : ${name(n.branch)} | sélecteur de mapping : ${name(n.mappingSelect)} | bouton : ${name(n.removeButton)} | (pas d’arête : ordre de la liste) |\n`
    : `| ${r.label} | ${name(n.previousNode)} | ${name(n.sourceHandle)} | ${name(n.targetHandle)} | ${name(n.edge)} |\n`;
}
md += '\n## (b) Tentatives de connexion au clavier\n\n';
for (const r of res.filter((x) => !x.error)) {
  md += `- **${r.label}** : ${r.keyboard.connectHow ?? (r.keyboard.connectAttempts ?? []).map((a) => `${a.how} → ${JSON.stringify(Object.fromEntries(Object.entries(a).filter(([k]) => k !== 'how')))}`).join(' ; ')}\n`;
}
md += '\n## (e) Annonces lecteur d’écran (régions live)\n\n';
for (const r of res.filter((x) => !x.error)) {
  md += `- **${r.label}** : régions = ${JSON.stringify(r.live.regions.map((x) => x.ariaLive ?? x.role))} ; annonces après parcours clavier = ${JSON.stringify(r.live.afterKeyboard)} ; après connexion pointeur = ${JSON.stringify(r.live.afterPointer ?? [])} ; descriptions (aria-describedby) = ${JSON.stringify(r.live.describedByTexts)}\n`;
}
md += '\nCaptures : `results/<builder>-initial.png`, `-keyboard.png`, `-click-connect.png`, `-drag-connect.png`. Détail brut : `results/<builder>.json`.\n';
writeFileSync(join(OUT, 'RESULTS.md'), md);
console.log(md);
