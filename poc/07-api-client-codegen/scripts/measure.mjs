// Generates a client with each tool from ./openapi.json, then measures it. Expects the nest-zod server on 127.0.0.1:44050.
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
process.chdir(ROOT);
const UID = `${process.getuid()}:${process.getgid()}`;
const TOOLS = {
  'hey-api': 'npx openapi-ts -i openapi.json -o gen/hey-api -p @hey-api/client-fetch @tanstack/react-query --no-log-file -s',
  orval: 'npx orval --config orval.config.ts',
  'openapi-typescript': 'npx openapi-typescript openapi.json -o gen/openapi-typescript/schema.d.ts',
  'openapi-generator': `docker run --rm --name poc-07-openapi-generator --user ${UID} -v "${ROOT}:/local" openapitools/openapi-generator-cli:v7.28.0 generate -i /local/openapi.json -g typescript-fetch -o /local/gen/openapi-generator --additional-properties=supportsES6=true`,
  kubb: 'npx kubb generate --config kubb.config.ts',
  'swagger-typescript-api': 'npx swagger-typescript-api generate --path openapi.json --output gen/swagger-typescript-api --name api.ts',
};
// Read from the samples/ code (see README): whether the 404 body is typed without a cast.
const ERRORS_TYPED = {
  'hey-api': 'oui (error: ErrorOutput)',
  orval: 'oui (union discriminée par status)',
  'openapi-typescript': 'oui (error: ErrorOutput)',
  'openapi-generator': 'non (ResponseError + Response brute)',
  kubb: 'oui (ErrorOutput | EmptyErrorBody, throwOnError:false)',
  'swagger-typescript-api': 'partiel (type généré, mais exception `unknown` : cast requis)',
};
const DOM = /\b(window|document|XMLHttpRequest|localStorage|sessionStorage|navigator)\b/;

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const sh = (cmd) => { const r = spawnSync('bash', ['-c', cmd], { encoding: 'utf8' }); return { code: r.status, out: (r.stdout + r.stderr).trim() }; };
const bareImports = (src) => [...src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'".][^'"]*)['"]/g)].map((m) => m[1]).filter((s) => !s.startsWith('node:'))
  .map((s) => (s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0]));
const tail = (s, n = 600) => s.slice(-n);

mkdirSync('build', { recursive: true });
const results = {};
for (const [tool, cmd] of Object.entries(TOOLS)) {
  const r = (results[tool] = { command: cmd });
  rmSync(`gen/${tool}`, { recursive: true, force: true });
  const t0 = performance.now();
  const gen = sh(cmd);
  r.generationMs = Math.round(performance.now() - t0);
  r.generationOk = gen.code === 0;
  if (!r.generationOk) { r.generationError = tail(gen.out); continue; }

  const files = walk(`gen/${tool}`);
  const code = files.filter((f) => /\.tsx?$/.test(f));
  const sources = code.map((f) => readFileSync(f, 'utf8'));
  r.files = files.length;
  r.tsFiles = code.length;
  r.loc = sources.reduce((n, s) => n + s.split('\n').filter((l) => l.trim()).length, 0);
  r.bytes = code.reduce((n, f) => n + statSync(f).size, 0);
  const sample = readFileSync(`samples/${tool}.ts`, 'utf8');
  r.runtimeDependencies = [...new Set([...sources.flatMap(bareImports), ...bareImports(sample)])].sort();
  r.domGlobals = sources.flatMap((s, i) => s.split('\n').map((l, j) => ({ l, where: `${code[i]}:${j + 1}` })))
    .filter(({ l }) => DOM.test(l) && !/^\s*(\*|\/\/|\/\*)/.test(l)).map(({ l, where }) => `${where}: ${l.trim().slice(0, 120)}`);
  r.tanstackHooks = sources.some((s) => /@tanstack\/react-query/.test(s) && /\buse[A-Z]\w*|queryOptions/.test(s));
  r.errorsTyped = ERRORS_TYPED[tool];

  // tsc --strict on generated code + sample (DOM lib, as in a web app), then without DOM (Node types only)
  writeFileSync(`build/tsconfig.${tool}.json`, JSON.stringify({ extends: '../tsconfig.json', include: [`../samples/${tool}.ts`, `../gen/${tool}/**/*.ts`] }));
  writeFileSync(`build/tsconfig.${tool}.nodom.json`, JSON.stringify({ extends: `./tsconfig.${tool}.json`, compilerOptions: { lib: ['es2023'], types: ['node'] } }));
  const tsc = sh(`npx tsc -p build/tsconfig.${tool}.json`);
  r.tscStrict = tsc.code === 0; if (!r.tscStrict) r.tscStrictErrors = tail(tsc.out, 1200);
  const tscNoDom = sh(`npx tsc -p build/tsconfig.${tool}.nodom.json`);
  r.tscStrictNoDom = tscNoDom.code === 0; if (!r.tscStrictNoDom) r.tscStrictNoDomErrors = tail(tscNoDom.out, 800);

  // esbuild bundle of the sample (one call), minified, then gzip size; the bundle is also what we run with Node 24.
  const b = sh(`npx esbuild samples/${tool}.ts --bundle --minify --format=esm --platform=browser --outfile=build/${tool}.mjs --log-level=error`);
  r.bundleOk = b.code === 0;
  if (r.bundleOk) {
    const buf = readFileSync(`build/${tool}.mjs`);
    r.bundleBytes = buf.length; r.bundleGzipBytes = gzipSync(buf, { level: 9 }).length;
    const run = sh(`node build/${tool}.mjs`);
    let out = null; try { out = JSON.parse(run.out.split('\n').pop()); } catch {}
    r.sampleOutput = out ?? tail(run.out);
    r.sampleCallWorks = !!out && out.name === 'Daily digest' && out.status404 === 404 && typeof out.message === 'string';
  } else r.bundleError = tail(b.out);
}

const versions = JSON.parse(execSync('npm ls --depth=0 --json', { encoding: 'utf8' })).dependencies;
const out = { generatedAt: new Date().toISOString(), load: readFileSync('/proc/loadavg', 'utf8').trim(), node: process.version,
  versions: Object.fromEntries(Object.entries(versions).map(([k, v]) => [k, v.version])), openapiGenerator: 'openapitools/openapi-generator-cli:v7.28.0', results };
writeFileSync('results/results.json', JSON.stringify(out, null, 2));

const yn = (b) => (b ? 'oui' : 'non');
const L = ['# Résultats PoC 07 : génération du client API', '', `Généré le ${out.generatedAt} par \`run.sh\` (Node ${out.node}, charge machine \`${out.load}\` : temps indicatifs). Spec d'entrée : NestJS + nestjs-zod du PoC 06.`, '',
  '| Outil | Génération (s) | Fichiers (.ts) | LOC | Taille (Ko) | Dépendances runtime | tsc --strict (DOM) | tsc --strict sans DOM | Appel Node 24 OK | Globals DOM | Bundle min+gzip (o) | Hooks TanStack | Erreurs typées |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
for (const [t, r] of Object.entries(results)) {
  if (!r.generationOk) { L.push(`| ${t} | échec | | | | | | | | | | | |`); continue; }
  L.push(`| ${t} | ${(r.generationMs / 1000).toFixed(1)} | ${r.files} (${r.tsFiles}) | ${r.loc} | ${(r.bytes / 1024).toFixed(1)} | ${r.runtimeDependencies.join(', ') || 'aucune'} | ${yn(r.tscStrict)} | ${yn(r.tscStrictNoDom)} | ${yn(r.sampleCallWorks)} | ${r.domGlobals.length} | ${r.bundleGzipBytes ?? 'échec'} | ${yn(r.tanstackHooks)} | ${r.errorsTyped} |`);
}
L.push('', '## Détails', '');
for (const [t, r] of Object.entries(results)) {
  if (!r.generationOk) { L.push(`- **${t}** : génération en échec : \`${r.generationError}\``); continue; }
  if (r.domGlobals.length) L.push(`- **${t}** globals DOM : ${r.domGlobals.map((x) => `\`${x.replace(/`/g, "'")}\``).join(' ; ')}`);
  if (!r.tscStrict) L.push(`- **${t}** tsc (DOM) : \`${r.tscStrictErrors.replace(/\s+/g, ' ').slice(0, 400)}\``);
  if (!r.tscStrictNoDom) L.push(`- **${t}** tsc sans DOM : \`${r.tscStrictNoDomErrors.replace(/\s+/g, ' ').slice(0, 400)}\``);
  L.push(`- **${t}** sortie de l'appel : \`${JSON.stringify(r.sampleOutput)}\``);
}
writeFileSync('results/RESULTS.md', L.join('\n') + '\n');
console.log(L.join('\n'));
