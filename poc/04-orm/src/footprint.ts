// (f) Taille d'installation + nombre de paquets (runtime et outillage), démarrage à froid, étape de codegen.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(`${ROOT}package.json`, 'utf8'));
const ver = (n: string) => pkg.dependencies[n] ?? pkg.devDependencies[n];
const sh = (c: string, cwd = ROOT) => execSync(c, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const SETS: Record<string, { runtime: string[]; tooling: string[] }> = {
  raw: { runtime: ['pg'], tooling: [] },
  drizzle: { runtime: ['drizzle-orm', 'pg'], tooling: ['drizzle-kit'] },
  prisma: { runtime: ['@prisma/client', '@prisma/adapter-pg', 'pg'], tooling: ['prisma'] },
  typeorm: { runtime: ['typeorm', 'pg'], tooling: [] }, // CLI incluse dans le paquet
  kysely: { runtime: ['kysely', 'pg'], tooling: [] },
  mikroorm: { runtime: ['@mikro-orm/core', '@mikro-orm/postgresql'], tooling: [] }, // @mikro-orm/cli + migrations non mesurés
  sequelize: { runtime: ['sequelize', 'pg', 'pg-hstore'], tooling: [] },
};

function install(dir: string, deps: string[]) {
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/package.json`, JSON.stringify({ name: 'fp', private: true, dependencies: Object.fromEntries(deps.map((d) => [d, ver(d)])) }));
  sh('npm install --ignore-scripts --no-audit --no-fund --loglevel=error', dir);
  const bytes = Number(sh('du -sb node_modules', dir).split(/\s+/)[0]);
  const packages = sh('npm ls --all --parseable', dir).split('\n').length - 1;
  return { mb: Math.round(bytes / 1e5) / 10, packages };
}

const out: Record<string, any> = {};
for (const [orm, s] of Object.entries(SETS)) {
  const r: Record<string, unknown> = { runtimePackages: s.runtime.map((d) => `${d}@${ver(d)}`) };
  r.runtime = install(`${ROOT}.footprint/${orm}`, s.runtime);
  if (s.tooling.length) r.withTooling = install(`${ROOT}.footprint/${orm}-tooling`, [...s.runtime, ...s.tooling]);
  const cold = [];
  sh(`node src/cold.ts ${orm}`); // échauffement du cache disque
  for (let i = 0; i < 5; i++) cold.push(JSON.parse(sh(`node src/cold.ts ${orm}`).split('\n').at(-1)!));
  r.coldStart = { runs: 5, importMsMedian: median(cold.map((c) => c.importMs)), initAndFirstQueryMsMedian: median(cold.map((c) => c.initAndFirstQueryMs)), processStartToFirstQueryMsMedian: median(cold.map((c) => c.processStartToFirstQueryMs)) };
  r.codegen = orm === 'prisma' ? 'oui (prisma generate)' : 'non';
  if (orm === 'prisma') {
    const t = []; for (let i = 0; i < 3; i++) { const t0 = performance.now(); sh('npx prisma generate'); t.push(Math.round(performance.now() - t0)); }
    r.codegenMsMedian = median(t);
    r.generatedClientKB = Math.round(Number(sh('du -sb src/generated/prisma').split(/\s+/)[0]) / 1024);
  }
  out[orm] = r;
  console.log(orm, JSON.stringify(r));
}
rmSync(`${ROOT}.footprint`, { recursive: true, force: true });
writeFileSync(`${ROOT}results/footprint.json`, JSON.stringify(out, null, 2));
