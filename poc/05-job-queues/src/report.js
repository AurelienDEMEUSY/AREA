// results.json -> RESULTS.md (French)
const ok = (t) => (t?.error ? `ERREUR : ${t.error}` : t?.pass ? 'OK' : 'ÉCHEC');
const mem = (o) => (o ? Object.entries(o).map(([k, v]) => `${k.replace('poc-05-', '')} ${v ?? '?'} Mio`).join(', ') : '?');

function cells(c) {
  const { a, b, c: cc, d, e, f, g, h } = c;
  return {
    a: !a ? '?' : a.error ? `ERREUR : ${a.error}` : a.transactional
      ? `${ok(a)} : job annulé avec le rollback (${a.rolledBackJobExists ? 'présent' : 'absent'}), présent après commit (${a.committedJobExists})`
      : `NON transactionnel : job orphelin après rollback = ${a.orphanJobAfterRollback}`,
    b: !b ? '?' : b.error ? `ERREUR : ${b.error}` : b.reexecuted
      ? `${ok(b)} : ré-exécuté ${(b.recoveryMs / 1000).toFixed(1)} s après le SIGKILL, ${b.executions} exécutions, perte : ${b.lost ? 'oui' : 'non'}`
      : `ÉCHEC : pas ré-exécuté en ${b.waitedMs / 1000} s (perte tant que le verrou n'expire pas)`,
    c: !cc ? '?' : cc.error ? `ERREUR : ${cc.error}` : `${ok(cc)} : ${cc.processed}/${cc.enqueued} traités, ${cc.duplicates} doublon(s), ${cc.missing} manquant(s), vidage ${cc.drainMs ?? '?'} ms`,
    d: !d ? '?' : d.error ? `ERREUR : ${d.error}` : `${ok(d)} : ${d.flakyAttempts} tentatives, délais observés ${d.observedBackoffMs.join(' / ')} ms ; dead-letter ${d.deadLettered ? 'oui' : 'non'} après ${d.attemptsBeforeDead} tentatives ; rejeu ${d.replaySucceeded ? 'OK' : 'échec'}`,
    e: !e ? '?' : e.error ? `ERREUR : ${e.error}` : !e.supported ? `non supporté (${e.note})`
      : `${ok(e)} : ${e.ticks} ticks (pas ${e.tickSeconds} s), exécutions par tick [${e.executionsPerTick.join(', ')}] (total ${e.totalExecutions} pour ${e.expectedOccurrences} occurrences attendues), 1re exécution ${e.firstExecAfterMs ?? '?'} ms après le démarrage des répliques`,
    f: !f ? '?' : f.error ? `ERREUR : ${f.error}` : `${ok(f)} : déclenché à ${f.firedAfterMs != null ? (f.firedAfterMs / 1000).toFixed(1) + ' s' : 'jamais'} (retard ${f.latenessMs ?? '?'} ms), ${f.executions} exécution(s)`,
    g: !g ? '?' : g.error ? `ERREUR : ${g.error}` : g.median,
    gIdle: g?.idleLatencyMs,
    h,
  };
}

export function toMarkdown(r) {
  const lines = [`# Résultats PoC 05 : files de jobs`, '', `Exécution du ${r.date}, Node ${r.node}, ${r.runs} runs de débit (médiane), ${r.nPerf} jobs par run, durée totale ${r.totalSeconds} s.`, '',
    `Mesures provisoires : d'autres PoC chargeaient la machine pendant l'exécution.`, ''];
  lines.push('## Débit et empreinte (g, h)', '', '| Candidat | Enqueue (jobs/s) | Traitement (jobs/s) | Latence enqueue→début p50 / p99 sous rafale (ms) | Latence à vide p50 / p99 (ms) | Conteneurs en plus | RAM infra au repos | RAM infra pic pendant (g) | Licence |', '|---|---|---|---|---|---|---|---|---|');
  for (const [name, c] of Object.entries(r.candidates)) {
    if (c.error) { lines.push(`| ${c.info.label} | ERREUR : ${c.error} | | | | | | | |`); continue; }
    const x = cells(c);
    const g = typeof x.g === 'string' ? { enqueueRate: x.g } : x.g ?? {};
    lines.push(`| ${c.info.label} | ${g.enqueueRate ?? '?'} | ${g.processRate ?? '?'} | ${g.p50 ?? '?'} / ${g.p99 ?? '?'} | ${x.gIdle?.p50 ?? '?'} / ${x.gIdle?.p99 ?? '?'} | ${x.h?.extraContainers ?? '?'} | ${mem(x.h?.idleMemMiB)} | ${mem(x.h?.peakMemDuringGMiB)} | ${c.info.license} |`);
  }
  lines.push('', '## Tests fonctionnels (a) à (f)', '');
  for (const [name, c] of Object.entries(r.candidates)) {
    lines.push(`### ${c.info.label} (${c.info.version})`, '');
    if (c.error) { lines.push(`ERREUR : ${c.error}`, ''); continue; }
    const x = cells(c);
    lines.push(`- (a) enqueue transactionnel : ${x.a}`, `- (b) crash du worker : ${x.b}`, `- (c) arrêt / 1000 jobs / redémarrage : ${x.c}`,
      `- (d) retries et dead-letter : ${x.d}`, `- (e) planification sur 3 répliques (60 s) : ${x.e}`, `- (f) job différé de 60 s + crash du worker : ${x.f}`, '');
  }
  const n = r.naive;
  lines.push('### Baseline naïve (node-cron dans chaque réplique, comme @nestjs/schedule)', '',
    n?.error ? `ERREUR : ${n.error}` : `- (e) ${n?.ticks} ticks de 10 s, exécutions par tick [${n?.executionsPerTick?.join(', ')}] (total ${n?.totalExecutions} pour ${n?.expectedOccurrences} occurrences attendues)`, '');
  return lines.join('\n');
}
