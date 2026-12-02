// Measures every app in ../apps and writes ../results/results.json + RESULTS.md.
// Usage: node measure.mjs [app ...]   (default: all)
import { execSync, spawn } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'results');
mkdirSync(OUT, { recursive: true });
const APPS = {
  react: { port: 45011, label: 'React 19 + Vite', headless: 'react-aria-components', i18n: 'react-i18next' },
  vue: { port: 45012, label: 'Vue 3 + Vite', headless: 'reka-ui', i18n: 'vue-i18n' },
  svelte: { port: 45013, label: 'Svelte 5 + Vite', headless: 'bits-ui', i18n: 'svelte-i18n' },
  solid: { port: 45014, label: 'SolidJS 2 + Vite', headless: '@kobalte/core', i18n: '@solid-primitives/i18n' },
  angular: { port: 45015, label: 'Angular 22 (CLI, standalone)', headless: '@angular/aria', i18n: '@ngx-translate/core' },
  preact: { port: 45016, label: 'Preact 11 + Vite', headless: '(native <select>)', i18n: 'react-i18next (preact/compat)' },
};
const selected = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(APPS);
const sh = (cmd, cwd) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NG_CLI_ANALYTICS: 'false', CI: '1' } }).toString();
const timed = (cmd, cwd) => { const t = performance.now(); sh(cmd, cwd); return (performance.now() - t) / 1000; };
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const version = (dir, pkg) => { try { return JSON.parse(readFileSync(join(dir, 'node_modules', pkg, 'package.json'))).version; } catch { return null; } };

const results = [];
for (const name of selected) {
  const app = APPS[name], dir = join(ROOT, 'apps', name);
  const r = { name, ...app, ok: true };
  console.error(`== ${name}`);
  try {
    rmSync(join(dir, 'node_modules'), { recursive: true, force: true });
    rmSync(join(dir, 'dist'), { recursive: true, force: true });
    r.installSeconds = +timed('npm ci --no-audit --no-fund --loglevel=error', dir).toFixed(2);
    const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json')));
    r.dependencyCount = Object.keys(lock.packages).filter((k) => k.startsWith('node_modules/')).length;
    r.directDependencies = Object.keys({ ...lock.packages[''].dependencies, ...lock.packages[''].devDependencies }).length;
    r.nodeModulesMB = +(Number(sh('du -sb node_modules', dir).split('\t')[0]) / 1e6).toFixed(1);
    const builds = [];
    for (let i = 0; i < 3; i++) { rmSync(join(dir, 'dist'), { recursive: true, force: true }); builds.push(timed('npm run build --silent', dir)); }
    r.buildSeconds = builds.map((b) => +b.toFixed(2));
    r.buildMedianSeconds = +median(builds).toFixed(2);
    const dist = existsSync(join(dir, 'dist', name, 'browser')) ? join(dir, 'dist', name, 'browser') : join(dir, 'dist');
    r.distDir = dist.slice(ROOT.length);
    const js = walk(dist).filter((f) => f.endsWith('.js'));
    r.jsFiles = js.length;
    r.jsRawKB = +(js.reduce((a, f) => a + statSync(f).size, 0) / 1024).toFixed(1);
    r.jsGzipKB = +(js.reduce((a, f) => a + gzipSync(readFileSync(f), { level: 9 }).length, 0) / 1024).toFixed(1);
    const src = walk(join(dir, 'src')).filter((f) => ['.ts', '.tsx', '.vue', '.svelte', '.html'].includes(extname(f)));
    r.loc = src.reduce((a, f) => a + readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).length, 0);
    r.locI18nMessages = src.filter((f) => /i18n\.ts$/.test(f)).reduce((a, f) => a + readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).length, 0);
    r.versions = Object.fromEntries(Object.keys({ ...lock.packages[''].dependencies, ...lock.packages[''].devDependencies }).map((p) => [p, version(dir, p)]));
    // e2e: static server + Playwright (keyboard flow + axe)
    const srv = spawn('node', [join(ROOT, 'bench/serve.mjs'), dist, String(app.port)], { stdio: 'ignore' });
    await new Promise((res) => setTimeout(res, 500));
    try { sh(`node e2e.mjs ${name} http://127.0.0.1:${app.port}/ ${OUT}`, join(ROOT, 'bench')); }
    finally { srv.kill(); }
    const e2e = JSON.parse(readFileSync(join(OUT, `${name}.e2e.json`)));
    r.keyboardFlowPass = e2e.keyboardFlowPass;
    r.keyboardFailedStep = e2e.steps.find((s) => !s.ok) ?? null;
    r.axeViolationNodes = e2e.axe.nodes;
    r.axeRules = e2e.axe.rules;
    r.axeByImpact = e2e.axe.byImpact;
    r.pageErrors = e2e.pageErrors.length;
  } catch (e) {
    r.ok = false;
    r.error = String(e.stderr ?? e.message ?? e).slice(0, 2000);
  }
  results.push(r);
}

// Ecosystem table: latest versions + last publish date queried from the npm registry at run time
const ECO = {
  'headless a11y': ['react-aria-components', '@radix-ui/react-select', 'reka-ui', 'bits-ui', '@kobalte/core', '@angular/aria', '@angular/cdk'],
  i18n: ['react-i18next', 'i18next', 'vue-i18n', 'svelte-i18n', '@inlang/paraglide-js', '@solid-primitives/i18n', '@ngx-translate/core', '@angular/localize', 'preact-i18next'],
  'flow/canvas': ['@xyflow/react', '@xyflow/svelte', '@vue-flow/core', 'rete'],
  'mobile sibling': ['react-native', 'expo', '@capacitor/core', 'nativescript', 'nativescript-vue', 'svelte-native', '@lynx-js/react', '@ionic/angular'],
};
const ecosystem = {};
for (const [cat, pkgs] of Object.entries(ECO)) {
  ecosystem[cat] = pkgs.map((p) => {
    try { const j0 = JSON.parse(sh(`npm view ${p} version time.modified --json`)); const j = Array.isArray(j0) ? j0[0] : j0; return { pkg: p, version: j.version, lastPublish: j['time.modified']?.slice(0, 10) }; }
    catch (e) { return { pkg: p, error: 'npm view failed' }; }
  });
}

const meta = { date: new Date().toISOString(), node: process.version, npm: sh('npm -v').trim(), cpus: (await import('node:os')).cpus().length, note: 'Timings provisional: shared CPU, warm npm cache. Build = median of 3.' };
writeFileSync(join(OUT, 'results.json'), JSON.stringify({ meta, apps: results, ecosystem }, null, 2));

const row = (r) => r.ok
  ? `| ${r.label} | ${r.installSeconds} | ${r.dependencyCount} | ${r.nodeModulesMB} | ${r.buildMedianSeconds} (${r.buildSeconds.join(' / ')}) | ${r.jsRawKB} | ${r.jsGzipKB} | ${r.loc} | ${r.axeViolationNodes} ${r.axeRules.length ? '(' + r.axeRules.join(', ') + ')' : ''} | ${r.keyboardFlowPass ? 'PASS' : 'FAIL: ' + (r.keyboardFailedStep?.step ?? '?') + ' — ' + (r.keyboardFailedStep?.error ?? '')} |`
  : `| ${r.label} | ÉCHEC : ${r.error.split('\n')[0]} | | | | | | | | |`;
let md = `# Résultats PoC 08 — frameworks web\n\n${meta.date} — Node ${meta.node}, npm ${meta.npm}, ${meta.cpus} CPU. ${meta.note}\n\n`;
md += '| App | install (s) | paquets | node_modules (MB) | build médiane (s) (3 runs) | JS brut (KiB) | JS gzip -9 (KiB) | LOC src | axe WCAG 2.2 AA (nœuds) | parcours clavier |\n|---|---|---|---|---|---|---|---|---|---|\n';
md += results.map(row).join('\n') + '\n\n## Versions installées\n\n';
md += results.filter((r) => r.ok).map((r) => `- **${r.name}** : ${Object.entries(r.versions).map(([k, v]) => `${k}@${v}`).join(', ')}`).join('\n');
md += '\n\n## Écosystème (npm, au moment du run)\n\n| Catégorie | Paquet | Version | Dernière publication |\n|---|---|---|---|\n';
for (const [cat, list] of Object.entries(ecosystem)) for (const e of list) md += `| ${cat} | ${e.pkg} | ${e.version ?? e.error} | ${e.lastPublish ?? ''} |\n`;
writeFileSync(join(OUT, 'RESULTS.md'), md);
console.log(md);
