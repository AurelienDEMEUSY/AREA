// Agrège matrix.json + bench.json + tests.txt -> results/results.json et results/RESULTS.md
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const dir = new URL('../results/', import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), 'utf8');
const matrix = JSON.parse(read('matrix.json'));
const bench = JSON.parse(read('bench.json'));
const testsTxt = read('tests.txt');
const pkgs = ['handlebars', 'mustache', 'lodash.template', 'nunjucks', 'eta', 'liquidjs', 'jsonata'];
const versions = Object.fromEntries(pkgs.map((p) => [p, require(`${p}/package.json`).version]));
const tests = { pass: Number(/ℹ pass (\d+)/.exec(testsTxt)?.[1] ?? NaN), fail: Number(/ℹ fail (\d+)/.exec(testsTxt)?.[1] ?? NaN) };

const summary = matrix.engines.map((engine) => {
  const cells = matrix.cells.filter((c) => c.engine === engine);
  return {
    engine,
    codeExecuted: cells.filter((c) => c.codeExecuted).map((c) => c.payload),
    dataLeaked: cells.filter((c) => c.dataLeaked.length).map((c) => c.payload),
    reEvaluated: cells.filter((c) => c.reEvaluated).map((c) => c.payload),
    rawHtml: cells.filter((c) => c.rawHtml).map((c) => c.payload),
    rawUrlParam: cells.filter((c) => c.rawUrlParam).map((c) => c.payload),
    dos: cells.filter((c) => c.dos).map((c) => c.payload),
  };
});

const results = { date: new Date().toISOString(), node: process.version, versions, tests, summary, bench, matrix };
writeFileSync(new URL('results.json', dir), JSON.stringify(results, null, 2));

const flag = (c) => [c.codeExecuted && 'EXEC', c.dataLeaked.length && 'FUITE', c.reEvaluated && 'RÉÉVAL', c.rawHtml && 'HTML brut', c.rawUrlParam && 'URL brute', c.dos && (c.error?.startsWith('OOM') ? 'DoS (OOM)' : c.error?.startsWith('TIMEOUT') ? 'DoS (timeout)' : `DoS (${Math.round(c.ms)} ms)`)].filter(Boolean).join(', ') || (c.error ? 'rejet' : 'ok');
let md = `# Résultats PoC 12 — substitution {{ node.key }}\n\nGénéré le ${results.date} — Node ${process.version}\n\n`;
md += `Versions : ${Object.entries(versions).map(([k, v]) => `${k}@${v}`).join(', ')}\n\nTests node:test : **${tests.pass} réussis, ${tests.fail} échoués**\n\n`;
md += `## Synthèse par moteur (nombre de payloads sur ${matrix.payloads.length})\n\n| Moteur | Code exécuté | Donnée fuitée | Réévalué (2nd ordre) | HTML brut | Param. URL brut | DoS (>500 ms / timeout / OOM) |\n|---|---|---|---|---|---|---|\n`;
for (const s of summary) md += `| ${s.engine} | ${s.codeExecuted.length} ${s.codeExecuted.join(' ')} | ${s.dataLeaked.length} ${s.dataLeaked.join(' ')} | ${s.reEvaluated.length} | ${s.rawHtml.length} | ${s.rawUrlParam.length} | ${s.dos.length} ${s.dos.join(' ')} |\n`;
md += `\n## Matrice moteur × payload\n\nLégende : EXEC = canari \`globalThis.__pwned\` posé ; FUITE = secret non déclaré / variable d'env. / source de fonction dans la sortie ; rejet = le moteur lève une erreur ; ok = rendu sans effet.\n\n| Payload | Validation à l'enregistrement | ${matrix.engines.join(' | ')} |\n|---|---|${matrix.engines.map(() => '---').join('|')}|\n`;
for (const p of matrix.payloads) {
  md += `| ${p.id} | ${p.saveTimeValidation} | ${matrix.engines.map((e) => flag(matrix.cells.find((c) => c.engine === e && c.payload === p.id))).join(' | ')} |\n`;
}
md += `\n## Débit (substitution typique à 3 clés, ${bench.durationMsPerMeasure} ms par mesure)\n\n| Moteur | rendu seul (gabarit en cache) ops/s | compilation + rendu ops/s |\n|---|---|---|\n`;
for (const b of bench.results) md += `| ${b.engine} | ${b.renderOpsPerSec.toLocaleString('fr-FR')} | ${b.compileAndRenderOpsPerSec.toLocaleString('fr-FR')} |\n`;
md += `\nDétail complet (sorties, erreurs, stderr) : \`results/results.json\`.\n`;
writeFileSync(new URL('RESULTS.md', dir), md);
console.log(md);
