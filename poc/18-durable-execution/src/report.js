// results.json -> RESULTS.md (French). Prints measured values only; a failed test prints its error.
const yes = (b) => (b ? 'oui' : 'non');
const err = (t) => (t?.error ? `ERREUR : ${t.error}` : null);
const mem = (o) => (o ? Object.entries(o).filter(([k]) => k !== 'error').map(([k, v]) => `${k} ${v}`).join(', ') : '?');

const mach = (m) => (m ? `loadavg ${m.loadavg}, profil ${m.power ?? '?'}, CPU ${m.cpuMHzAvg} MHz` : '?');
const cell = {
  a: (t) => err(t) ?? `${t.transactional ? 'transactionnel' : 'hors transaction'} ; orphelin après rollback : ${yes(t.orphanAfterRollback)}`,
  b: (t) => err(t) ?? `${t.resumedByOtherWorker ? `repris par un autre worker après ${(t.resumeMs / 1000).toFixed(1)} s` : `pas repris par un autre worker en 60 s${t.lateResumeMs ? ` (repris plus tard, ${(t.lateResumeMs / 1000).toFixed(0)} s après le kill ; terminé ×${t.step2CompletionsAtEnd})` : ''}`}${t.recoveredBySameIdentityMs ? ` ; repris par le même executorID en ${(t.recoveredBySameIdentityMs / 1000).toFixed(1)} s` : ''} ; step1 ×${t.step1Executions}, step2 démarré ×${t.step2Starts}, terminé ×${t.step2Completions}`,
  c: (t) => err(t) ?? `${t.completed}/${t.started}, ${t.duplicateSteps} doublon(s), exécutés pendant l'arrêt : ${t.ranWhileStopped}, vidage ${(t.drainMsIncludingWorkerStart / 1000).toFixed(1)} s`,
  d: (t) => err(t) ?? `délais ${t.observedDelaysMs.join(' / ')} ms ; échec terminal visible : ${yes(t.terminalFailureDetected)} (${t.attemptsBeforeFailure} tentatives) ; rejeu : ${yes(t.replayOk)}`,
  e: (t) => err(t) ?? `signal→reprise ${t.signalToResumeMs ?? '?'} ms, valeur « ${t.receivedValue ?? '-'} » ; expiration à ${t.expiredAfterS ?? '?'} s, statut ${t.statusExpired?.status ?? '?'}${t.statusExpired?.raw ? ` (${t.statusExpired.raw})` : ''}`,
  h: (t) => err(t) ?? `${t.areaLoc} lignes AREA${t.engineLoc ? ` + ${t.engineLoc} lignes de moteur maison` : ''} ; réactions ${t.conditionTrue.counts.reactionA}/${t.conditionTrue.counts.reactionB} (condition vraie), ${t.conditionFalse.counts.reactionA}/${t.conditionFalse.counts.reactionB} (fausse)`,
};

export function toMarkdown(r) {
  const C = Object.values(r.candidates);
  const L = [`# Résultats PoC 18 : moteurs d'exécution durable vs pg-boss`, '',
    `Exécution du ${r.date}, Node ${r.node}, durée ${r.totalSeconds} s. Workers : 1 processus, concurrence ${r.workerConcurrency}. (c) ${r.nC} workflows, (g) ${r.nG} workflows à 2 étapes, revue humaine (e) avec délai ${r.reviewTimeoutS} s.`, ''];
  for (const x of r.reruns ?? []) L.push(`Reprise du ${x.date} : ${x.candidates.join(', ')}, tests ${x.tests}${x.tests.includes('g') ? ` ((g) ${x.gRuns} runs, plafond ${x.gCapS} s par run)` : ''}, durée ${x.totalSeconds ?? '?'} s ; ces tests remplacent ceux du run initial. Machine au début : ${mach(x.machineStart)} ; à la fin : ${mach(x.machineEnd)}.`, '');
  L.push('## Synthèse (OK / ÉCHEC par test)', '', '| Candidat | (a) atomicité | (b) crash | (c) arrêt/200/redémarrage | (d) retries + rejeu | (e) revue humaine | (h) run AREA | (g) débit |', '|---|---|---|---|---|---|---|---|');
  for (const c of C) {
    if (c.error && !Object.keys(c.tests).length) { L.push(`| ${c.info.label} | ERREUR : ${c.error} |||||||`); continue; }
    const s = (k) => (!c.tests[k] ? '-' : c.tests[k].error ? 'ERREUR' : c.tests[k].pass ? 'OK' : 'ÉCHEC');
    L.push(`| ${c.info.label} | ${s('a')} | ${s('b')} | ${s('c')} | ${s('d')} | ${s('e')} | ${s('h')} | ${s('g')} |`);
  }
  L.push('', '## Débit et empreinte (f, g)', '', '| Candidat | workflows/s | latence p50 / p99 (ms) | démarrages/s | conteneurs en plus | images (Mo) | moteur prêt (ms) | worker prêt (ms) | RAM repos (Mio) | RAM pic pendant (g) (Mio) | Licence |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const c of C) {
    const g = c.tests.g ?? {}; const f = c.footprint ?? {};
    const range = g.runs > 1 ? ` (min ${g.workflowsPerSMin}, max ${g.workflowsPerSMax}, médiane de ${g.runs} runs)` : '';
    L.push(`| ${c.info.label} | ${g.error ? 'ERREUR' : g.workflowsPerS ?? '?'}${range}${g.completed < g.workflows ? ` (partiel : ${g.completed}/${g.workflows} en ${g.capS ?? 150} s)` : ''} | ${g.p50Ms ?? '?'} / ${g.p99Ms ?? '?'} | ${g.enqueuePerS ?? '?'} | ${f.extraContainers ?? '?'} | ${f.images ? Object.entries(f.images).map(([k, v]) => `${k.split('/').pop()} ${v}`).join(', ') : '?'} | ${f.engineReadyMs ?? '?'} | ${f.workerReadyMs ?? '?'} | ${mem(f.idleMemMiB)} | ${mem(g.peakMemMiB)} | ${c.info.license} |`);
  }
  L.push('', '## Détail par candidat', '');
  for (const c of C) {
    L.push(`### ${c.info.label}`, '', `Versions : ${c.info.versions}`, '');
    if (c.error) L.push(`ERREUR globale : ${c.error}`, '');
    for (const k of ['a', 'b', 'c', 'd', 'e', 'h']) if (c.tests[k]) L.push(`- (${k}) ${c.tests[k].pass ? 'OK' : 'ÉCHEC'} : ${cell[k](c.tests[k])}`);
    if (c.tests.d?.replayMethod) L.push(`- (d) méthode de rejeu : ${c.tests.d.replayMethod}`);
    if (c.tests.d?.failureStatus) L.push(`- (d) échec terminal tel que vu par le moteur : ${JSON.stringify(c.tests.d.failureStatus)}`);
    if (c.tests.g?.startMode) L.push(`- (g) démarrage : ${c.tests.g.startMode}, ${c.tests.g.completed}/${c.tests.g.workflows} terminés${c.tests.g.runs > 1 ? ' (minimum sur les runs)' : ''}`);
    for (const [i, x] of (c.tests.g?.detail ?? []).entries()) L.push(`  - (g) run ${i + 1} : début ${x.machineStart ? mach(x.machineStart) : `loadavg ${x.loadavg}`}, fin ${mach(x.machineEnd)} ; ${x.workflowsPerS} workflows/s, ${x.completed}/${x.workflows} terminés, p50 ${x.p50Ms} ms, p99 ${x.p99Ms} ms${x.error ? ` ; ERREUR : ${x.error}` : ''}`);
    L.push('');
  }
  if (r.note) L.push('## Provenance', '', r.note, '');
  return L.join('\n');
}
