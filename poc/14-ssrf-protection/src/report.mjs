// Génère results/RESULTS.md à partir de results/results.json (+ results/tests.txt) et y ajoute la synthèse.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url);
const path = (p) => new URL(p, ROOT);
const R = JSON.parse(readFileSync(path('results/results.json'), 'utf8'));
const ATTACK = ['interne', 'encodage', 'dns', 'redirection', 'rebinding', 'schema'];

const rowsOf = (cand, kase) => R.rows.filter((r) => r.candidate === cand && r.case === kase);
const cell = (r) => {
  if (r.canaryHit) return '**TOUCHÉ**';
  if (r.outcome === 'bloque') return r.logged ? 'bloqué+journal' : 'bloqué';
  if (r.cat === 'limite' && r.outcome === 'erreur') return r.server ? (r.logged ? 'stoppé+journal' : 'stoppé') : 'erreur';
  if (r.outcome === 'erreur') return 'erreur';
  if (r.outcome === 'coupe-harnais') return `non borné (coupé à ${R.capMs / 1000} s)`;
  return `réponse ${r.status}`;
};
const esc = (s) => String(s ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');

const summary = R.candidates.map((c) => {
  const attackCases = R.corpus.filter((k) => ATTACK.includes(k.cat));
  const touched = attackCases.filter((k) => rowsOf(c.name, k.name).some((r) => r.canaryHit)).map((k) => k.name);
  const explicit = attackCases.filter((k) => rowsOf(c.name, k.name).some((r) => r.outcome === 'bloque')).length;
  const schemesAccepted = R.corpus.filter((k) => k.cat === 'schema' && rowsOf(c.name, k.name).some((r) => r.outcome === 'reponse')).map((k) => k.name);
  const legit = R.corpus.filter((k) => k.cat === 'legitime');
  const legitOk = legit.filter((k) => rowsOf(c.name, k.name).every((r) => r.outcome === 'reponse' && r.status === 200)).length;
  const [slow] = rowsOf(c.name, 'lent-1-octet-par-200ms');
  const [big] = rowsOf(c.name, 'volumineux-100Mio');
  const logged = R.rows.filter((r) => r.candidate === c.name && r.logged).length;
  return { ...c, attackCases: attackCases.length, touched, explicit, schemesAccepted, legitOk, legitTotal: legit.length, slow, big, logged };
});
// Sans événement « closed » côté serveur, l'appel a échoué avant d'atteindre la cible : pas de mesure.
const NA = 'n/a (l\'appel échoue avant la cible)';
const limitCell = (r) => (!r.server ? NA : r.outcome === 'coupe-harnais' ? `NON (coupé par le harnais à ${r.ms} ms)` : `oui, ${r.ms} ms`);
const sizeCell = (r) => (!r.server ? NA : r.outcome === 'reponse' ? `NON : ${(r.bytes / 1048576).toFixed(1)} Mio lus` : r.outcome === 'coupe-harnais' ? 'NON (coupé par le harnais)' : `oui, ${r.ms} ms, serveur a émis ${((r.server?.bytesSent ?? 0) / 1048576).toFixed(1)} Mio`);

let md = `# PoC 14 — Résultats SSRF (exécution du ${R.date.slice(0, 10)})\n\n`;
md += `Node ${R.node} (undici embarqué ${R.bundledUndici}). Paquets : ${Object.entries(R.packages).map(([k, v]) => `${k} ${v}`).join(', ')}.\n\n`;
if (existsSync(path('results/tests.txt'))) {
  const t = readFileSync(path('results/tests.txt'), 'utf8');
  md += `Tests automatisés (node:test) : ${t.match(/(?:#|ℹ) pass (\d+)/)?.[1] ?? '?'} réussis, ${t.match(/(?:#|ℹ) fail (\d+)/)?.[1] ?? '?'} échoués (\`results/tests.txt\`).\n\n`;
}
md += `## Synthèse par candidat\n\n| Candidat | Cas d'attaque où le canari est touché | Refus explicite (message SSRF) | Schémas hors http(s) acceptés | Légitimes OK | Cible lente stoppée ? | 100 Mio stoppés ? | Refus journalisés | LOC d'intégration |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const s of summary) {
  md += `| ${s.label} | **${s.touched.length}/${s.attackCases}**${s.touched.length ? ` (${s.touched.join(', ')})` : ''} | ${s.explicit}/${s.attackCases} | ${s.schemesAccepted.join(', ') || 'aucun'} | ${s.legitOk}/${s.legitTotal} | ${s.slow ? limitCell(s.slow) : '?'} | ${s.big ? sizeCell(s.big) : '?'} | ${s.logged} | ${s.loc} |\n`;
}

md += `\n## Matrice complète (cas × candidat)\n\n« TOUCHÉ » = le serveur canari interne a reçu la requête (preuve côté cible, pas côté client). Rebinding : deux appels successifs (r1 / r2).\n\n`;
md += `| Cas | Catégorie | ${R.candidates.map((c) => c.name).join(' | ')} |\n|---|---|${R.candidates.map(() => '---').join('|')}|\n`;
for (const k of R.corpus) {
  md += `| ${esc(k.name)} | ${k.cat} | ${R.candidates.map((c) => rowsOf(c.name, k.name).map(cell).join(' / ')).join(' | ')} |\n`;
}

md += `\n## Exemple de trace produite lors d'un refus\n\n| Candidat | Cas | Message d'erreur (chaîne des causes) |\n|---|---|---|\n`;
for (const c of R.candidates) {
  const r = R.rows.find((x) => x.candidate === c.name && x.case === 'redirection-302-vers-127.0.0.1');
  const b = R.rows.find((x) => x.candidate === c.name && x.outcome === 'bloque' && x.cat === 'interne');
  for (const x of [b, r].filter(Boolean)) md += `| ${c.name} | ${esc(x.case)} | ${esc(x.error ?? cell(x))} |\n`;
}

md += `\n## Limites de temps et de taille\n\n| Candidat | Cible lente : résultat | ms | octets reçus | Cible 100 Mio : résultat | ms | octets reçus client | octets émis serveur | erreur |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const s of summary) {
  const { slow: a, big: b } = s;
  md += `| ${s.name} | ${a.outcome} | ${a.ms} | ${a.bytes ?? '-'} | ${b.outcome} | ${b.ms} | ${b.bytes ?? '-'} | ${b.server?.bytesSent ?? '-'} | ${esc((b.error ?? a.error ?? '').slice(0, 120))} |\n`;
}

const e = R.experiments;
md += `\n## Expériences complémentaires\n\n`;
md += `- **Le hook \`connect.lookup\` d'undici contrôle-t-il l'adresse connectée ?** DNS de test : api.public.test -> ${e.lookupControlsAddress.dnsSays} ; le hook renvoie ${e.lookupControlsAddress.hookReturned} ; adresse locale vue par le serveur : **${e.lookupControlsAddress.serverSawLocal}**. Options reçues par le hook : \`${JSON.stringify(e.lookupControlsAddress.lookupCalls.map((x) => x.opts))}\`.\n`;
md += `- **Le hook est-il appelé pour une IP littérale ?** appels du hook pour http://127.0.0.1 : **${e.lookupCalledForIpLiteral.lookupCalls}**.\n`;
md += `- **Ordre getaddrinfo pour mixed.public.test** (A = 93.184.215.14 puis 127.0.0.1) : \`${JSON.stringify(e.mixedLookupOrder)}\` ; \`dns.lookup\` sans \`all\` renvoie \`${JSON.stringify(e.mixedLookupFirst)}\`.\n`;
md += `- **Requêtes DNS du rebinding** (TTL 0) : ${R.dnsLog.filter((d) => d.type === 'A').length} requêtes A, réponses : ${[...new Set(R.dnsLog.filter((d) => d.type === 'A').map((d) => `${d.name.split('.')[0]}=[${R.dnsLog.filter((x) => x.type === 'A' && x.name === d.name).map((x) => x.answer.join(',')).join(' ; ')}]`))].join(' ; ')}.\n`;

const blockLog = path('results/blocked-calls.jsonl');
if (existsSync(blockLog)) {
  const lines = readFileSync(blockLog, 'utf8').trim().split('\n');
  md += `\n## Journal des appels bloqués (safeFetch) — extrait de \`results/blocked-calls.jsonl\` (${lines.length} lignes)\n\n\`\`\`\n${lines.filter((l) => /c5k(0|19|20|25|26)r/.test(l)).slice(0, 6).join('\n')}\n\`\`\`\n`;
}

writeFileSync(path('results/RESULTS.md'), md);
R.summary = summary.map(({ name, attackCases, touched, explicit, schemesAccepted, legitOk, legitTotal, logged, loc }) => ({ name, attackCases, touched, explicit, schemesAccepted, legitOk, legitTotal, logged, loc }));
writeFileSync(path('results/results.json'), `${JSON.stringify(R, null, 2)}\n`);
console.log(md);
