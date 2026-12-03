// Fusionne main.json + migrations.json + footprint.json + tsc.txt -> results/results.json et results/RESULTS.md.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const R = new URL('../results/', import.meta.url).pathname;
const rd = (f: string) => (existsSync(R + f) ? JSON.parse(readFileSync(R + f, 'utf8')) : {});
const main = rd('main.json'), mig = rd('migrations.json'), fp = rd('footprint.json');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const tsc = existsSync(R + 'tsc.txt') ? readFileSync(R + 'tsc.txt', 'utf8') : 'non exécuté';
const sub = (d: string) => { const p = JSON.parse(readFileSync(new URL(`../${d}/package.json`, import.meta.url), 'utf8')); return { ...p.dependencies, ...p.devDependencies }; };
const all = { meta: { ...main.meta, versions: { ...pkg.dependencies, ...pkg.devDependencies }, versionsDrizzleKitRc: sub('drizzle-rc'), versionsPrisma8: sub('prisma8') }, orms: main.orms, migrations: mig, footprint: fp, tsc };
writeFileSync(R + 'results.json', JSON.stringify(all, null, 2));

const yn = (b: unknown) => (b === true ? 'oui' : b === false ? 'non' : '—');
const ORMS = [...new Set([...Object.keys(main.orms ?? {}), ...Object.keys(mig), ...Object.keys(fp)])];
main.orms ??= {}; for (const o of ORMS) main.orms[o] ??= { fatal: 'non mesuré, interrompu' };
const L: string[] = ['# Résultats PoC 04 — ORM TypeScript sur PostgreSQL', '', `Généré le ${main.meta?.date} — Node ${main.meta?.node}, PostgreSQL ${main.meta?.postgres}. Paramètres : ${JSON.stringify(main.meta?.params)}. Énergie (profil / batterie) au début : ${main.meta?.powerAtStart ?? '—'}, à la fin : ${main.meta?.powerAtEnd ?? '—'}.`, ''];

L.push('## (a) Insert de dédoublonnage (50 appels parallèles × 100 clés, 3 runs)', '', '| ORM | Variante | Correct | Sait qui a gagné | Gagnants par run | Erreurs (total) | Exemple d\'erreur |', '|---|---|---|---|---|---|---|');
for (const o of ORMS) {
  const d = main.orms[o].dedup ?? {};
  if (d.error || main.orms[o].fatal) { L.push(`| ${o} | — | non | — | — | — | ${(d.error ?? main.orms[o].fatal).slice(0, 120)} |`); continue; }
  for (const [v, x] of Object.entries<any>(d)) {
    const ex = Object.keys(x.runs[0].errors)[0] ?? Object.keys(x.runs.at(-1).errors)[0] ?? '';
    L.push(`| ${o} | \`${v}\` | ${yn(x.correct)} | ${yn(x.canTellWinner)} | ${x.runs.map((r: any) => (x.canTellWinner ? r.winners : `? (${r.rowsInTable} lignes)`)).join(' / ')} | ${x.totalErrors} | ${ex.replace(/\|/g, '/').slice(0, 110)} |`);
  }
}

L.push('', '## (b) Transaction ORM + `pg-boss.send()` puis rollback forcé', '', '| ORM | Adaptateur pg-boss | Rollback : événement / job | Commit : événement / job | Correct |', '|---|---|---|---|---|');
const adapter: Record<string, string> = { raw: 'executeSql sur le PoolClient', drizzle: 'fromDrizzle(tx, sql)', 'drizzle-rc': 'fromDrizzle(tx, sql) (sql de drizzle-orm 1.0 RC)', prisma: 'fromPrisma(tx)', prisma8: 'maison : tx.raw.sql + returnsRow (fromPrisma(tx) impossible : pas de $queryRawUnsafe)', kysely: 'fromKysely(trx)', typeorm: 'maison : queryRunner.query', mikroorm: 'fromKysely(em.getTransactionContext())', sequelize: 'maison : sequelize.query(bind, transaction)' };
for (const o of ORMS) {
  const e = main.orms[o].enqueue ?? {};
  L.push(`| ${o} | ${adapter[o] ?? '?'} | ${e.rolledBack ? `${e.rolledBack.events} / ${e.rolledBack.jobs}` : '—'} | ${e.committed ? `${e.committed.events} / ${e.committed.jobs}` : '—'} | ${yn(e.pass)}${e.failError || e.okError || e.error ? ` (${(e.failError ?? e.okError ?? e.error).slice(0, 90)})` : ''} |`);
}

L.push('', '## (c) Filtre JSONB sur clé imbriquée (index GIN `jsonb_path_ops` + index B-tree d\'expression `config->\'trigger\'->>\'repo\'`)', '', '| ORM | API utilisée | SQL émis (extrait) | Index utilisé | Lignes |', '|---|---|---|---|---|');
for (const o of ORMS) {
  const j = main.orms[o].json ?? {};
  const where = (j.sql ?? '').replace(/^.*?\bwhere\b/is, 'WHERE').replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, 110);
  L.push(`| ${o} | \`${(j.api ?? '').replace(/\|/g, '/')}\` | \`${where || j.error || '—'}\` | ${yn(j.indexUsed)} | ${j.rowsReturned ?? '—'}/${j.expectedRows ?? '—'} |`);
}

L.push('', '## (d) Migrations générées (v1 → v2 : + `hook_events.processed_at`, + index `nodes.workflow_id`)', '', '| ORM | Génère du SQL relisible | Outil | Base nécessaire | Fichier |', '|---|---|---|---|---|');
for (const o of ORMS) { const m = mig[o] ?? {}; L.push(`| ${o} | ${m.error ? `ERREUR : ${m.error.slice(0, 80)}` : yn(m.generatesSql)} | ${m.tool ?? '—'} | ${yn(m.needsDb)} | ${m.file ?? '—'} |`); }

L.push('', '## (e) Bench (séquentiel, médiane de 3 runs après échauffement)', '', '| ORM | Insert 10k (lots de 100), lignes/s | Select par PK, req/s | Filtre JSONB, req/s |', '|---|---|---|---|');
for (const o of ORMS) { const b = main.orms[o].bench ?? {}; L.push(`| ${o} | ${b.insertRowsPerSec ?? b.error ?? '—'} | ${b.selectByPkPerSec ?? '—'} | ${b.jsonFilterPerSec ?? '—'} |`); }

L.push('', '## (f) Empreinte', '', '| ORM | Runtime : Mo / paquets | + outillage CLI : Mo / paquets | Import (ms) | Init + 1re requête (ms) | Process → 1re requête (ms) | Codegen |', '|---|---|---|---|---|---|---|');
for (const o of ORMS) {
  const f = fp[o] ?? {};
  L.push(`| ${o} | ${f.runtime ? `${f.runtime.mb} / ${f.runtime.packages}` : '—'} | ${f.withTooling ? `${f.withTooling.mb} / ${f.withTooling.packages}` : '—'} | ${f.coldStart?.importMsMedian ?? '—'} | ${f.coldStart?.initAndFirstQueryMsMedian ?? '—'} | ${f.coldStart?.processStartToFirstQueryMsMedian ?? '—'} | ${f.codegen ?? '—'}${f.codegenMsMedian ? ` (${f.codegenMsMedian} ms, client ${f.generatedClientKB} Kio)` : ''} |`);
}

L.push('', '## (g) `tsc --noEmit`', '', '```', tsc.trim(), '```', '');
writeFileSync(R + 'RESULTS.md', L.join('\n'));
console.log('RESULTS.md écrit');
