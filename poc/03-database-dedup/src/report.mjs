// results/results.json -> results/RESULTS.md (tableaux uniquement à partir des mesures).
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../results/', import.meta.url);
const { meta, dbs } = JSON.parse(readFileSync(new URL('results.json', dir), 'utf8'));
const yn = (b) => (b === true ? 'oui' : b === false ? 'non' : '—');
const err = (o) => (o?.error ? `ERREUR : ${o.error}` : null);
const errs = (runs) => { const all = {}; for (const r of runs ?? []) for (const [m, n] of Object.entries(r.errors)) all[m] = (all[m] ?? 0) + n; return Object.entries(all).map(([m, n]) => `${n}× ${m.slice(0, 70)}`).join(' ; ') || '0'; };
const L = [];
L.push('# Résultats PoC 03 — bases de données', '', `Généré le ${meta.date} — Node ${meta.node}, ${meta.host}, Docker ${meta.docker}.`, `Paramètres : ${JSON.stringify(meta.params)}. ${meta.note}`, '');

L.push('## (a) Dédoublonnage concurrent', '', `${meta.params.EVENTS} événements × ${meta.params.DUPS} livraisons, ${meta.params.CONC} connexions concurrentes, médiane de ${meta.params.RUNS} runs.`, '');
L.push('| SGBD | Variante | Correct | Gagnants par run | Clés à >1 gagnant | Lignes en base | Erreurs (total runs) | ops/s (médiane) |', '|---|---|---|---|---|---|---|---|');
for (const [k, r] of Object.entries(dbs)) {
  if (r.fatal) { L.push(`| ${k} | — | ÉCHEC | — | — | — | ${r.fatal.split('\n')[0].slice(0, 120)} | — |`); continue; }
  for (const [v, d] of Object.entries(r.dedup ?? {})) {
    if (d.error) { L.push(`| ${k} | ${v} | non | — | — | — | ${d.error.slice(0, 120)} | — |`); continue; }
    L.push(`| ${k} | \`${v}\` | ${yn(d.correct)} | ${d.runs.map((x) => x.winners).join(' / ')} | ${d.runs.map((x) => x.keysWithSeveralWinners).join(' / ')} | ${d.runs.map((x) => x.rowsInTable).join(' / ')} | ${errs(d.runs)} | ${d.opsPerSecMedian} |`);
  }
}

L.push('', '## (b) Atomicité, (c) DDL transactionnel, (e) cascade, (f) SKIP LOCKED', '');
L.push('| SGBD | (b) rollback complet | (c) schéma annulé après échec | (e) cascade complète | (f) SKIP LOCKED natif | (f) 2 workers : lignes distinctes | (f) 10 workers / 1000 jobs : uniques | (f) erreurs |', '|---|---|---|---|---|---|---|---|');
for (const [k, r] of Object.entries(dbs)) {
  if (r.fatal) continue;
  const sl = r.skipLocked ?? {};
  const ddl = err(r.transactionalDdl) ?? `${yn(r.transactionalDdl?.schemaRolledBack)}${r.transactionalDdl?.tableExists ? ' (table restée)' : ''}${r.transactionalDdlAutocommitBeforeDdlOff ? ` ; avec autocommit_before_ddl=false : ${yn(r.transactionalDdlAutocommitBeforeDdlOff.schemaRolledBack)}` : ''}`;
  const casc = err(r.cascade) ?? (r.cascade?.nativeCascade === false ? `non natif (orphelins : ${JSON.stringify(r.cascade.remainingAfterUserDeleteOnly)}) ; suppression manuelle en transaction : ${yn(r.cascade.manualTransaction?.pass)}`
    : `${yn(r.cascade?.pass)}${r.cascade?.pass ? '' : ` restants ${JSON.stringify(r.cascade?.remainingForDeletedUser)}`}${r.cascadeForeignKeysPragmaOff ? ` ; sans PRAGMA foreign_keys=ON : ${yn(r.cascadeForeignKeysPragmaOff.pass)}` : ''}`);
  L.push(`| ${k} | ${err(r.atomicity) ?? yn(r.atomicity?.pass)} | ${ddl} | ${casc} | ${err(sl) ?? yn(sl.supported)}${sl.skipLockedSyntax ? ` (${sl.skipLockedSyntax.slice(0, 40)})` : ''} | ${sl.twoWorkers ? yn(sl.twoWorkers.distinct) : '—'} | ${sl.workers ? `${sl.workers.unique}/${sl.workers.jobs} en ${sl.workers.ms} ms` : '—'} | ${sl.workers ? (Object.entries(sl.workers.errors).map(([m, n]) => `${n}× ${m.slice(0, 50)}`).join(' ; ') || '0') : '—'} |`);
}

L.push('', '## (d) Filtre sur clé JSON imbriquée indexée', '', '20 000 nœuds, 2 000 valeurs distinctes de `config.trigger.repo` (10 lignes attendues).', '');
L.push('| SGBD | Requête | Index utilisé (EXPLAIN) | Lignes | requêtes/s (médiane) |', '|---|---|---|---|---|');
for (const [k, r] of Object.entries(dbs)) {
  if (r.fatal) continue;
  if (r.json?.error) { L.push(`| ${k} | — | ERREUR : ${r.json.error} | — | — |`); continue; }
  for (const [v, j] of Object.entries(r.json ?? {})) L.push(`| ${k} | ${v} | ${yn(j.indexUsed)} | ${j.rowsReturned}/${j.expectedRows} | ${j.opsPerSecMedian} |`);
}

L.push('', '## (g) Exploitation', '');
L.push('| SGBD | Version mesurée | Image | Taille image (Mo) | Démarrage à froid → 1re requête (ms, médiane ; runs) | RAM au repos (MiB) | Licence |', '|---|---|---|---|---|---|---|');
for (const [k, r] of Object.entries(dbs)) {
  L.push(`| ${k} | ${r.version ?? '—'} | ${r.image ?? 'embarqué'} | ${r.imageSizeMB ?? '—'} | ${r.startup?.medianMs != null ? `${r.startup.medianMs} (${r.startup.coldStartToFirstQueryMs.join(', ')})` : (r.startup?.note ?? '—')} | ${r.idleRamMiB ?? '—'} | ${r.licence ?? '—'} |`);
}
writeFileSync(new URL('RESULTS.md', dir), L.join('\n') + '\n');
console.log('RESULTS.md écrit');
