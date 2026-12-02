// Agrège results/raw/kv.tsv (écrit par run.sh) en results/results.json et results/RESULTS.md.
import { readFileSync, writeFileSync } from 'node:fs';

const kv = {};
for (const line of readFileSync('results/raw/kv.tsv', 'utf8').split('\n').filter(Boolean)) {
  const [c, k, ...v] = line.split('\t');
  const raw = v.join('\t');
  (kv[c] ??= {})[k] = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw === 'true' || raw === 't' ? true : raw === 'false' || raw === 'f' ? false : raw;
}
const order = ['pgdump', 'pgdumpall', 'backup-local', 'pgbackrest', 'walg'];
const label = { pgdump: 'pg_dump -Fc + cron (sidecar)', pgdumpall: 'pg_dumpall + cron (sidecar)', 'backup-local': 'postgres-backup-local', pgbackrest: 'pgBackRest', walg: 'WAL-G' };
const physical = (c) => c === 'pgbackrest' || c === 'walg';
const cands = {};
for (const c of order) {
  if (!kv[c]) continue;
  const r = kv[c];
  r.pitr_demonstrated = physical(c) ? r.restore_data_identical === true && r.write_after_backup_kept === true : false;
  r.tokens_ciphertext_only = r.grep_control_hits > 0 && r.grep_token_plaintext_hits === 0;
  r.stored_outside_db_container = 'bind mount ./backups (hôte)';
  cands[c] = r;
}
writeFileSync('results/results.json', JSON.stringify({ generated_at: new Date().toISOString(), versions: kv.versions, dataset: kv.dataset, run: kv.run, dump_listing: kv.dump, candidates: cands }, null, 2));

const yn = (b) => (b === true ? 'oui' : b === false ? '**non**' : '—');
const mb = (n) => (typeof n === 'number' ? (n / 1e6).toFixed(1) + ' Mo' : '—');
const s = (n) => (typeof n === 'number' ? n.toFixed(1) + ' s' : '—');
const rows = (cols, f) => order.filter((c) => cands[c]).map((c) => `| ${label[c]} | ${cols.map((k) => f(k, cands[c][k], cands[c])).join(' | ')} |`).join('\n');
const md = `# PoC 16 — résultats bruts (${new Date().toISOString().slice(0, 16)}Z)

Jeu de données : ${kv.dataset?.rows} ; taille de la base ${mb(kv.dataset?.db_bytes)} ; seed ${s(kv.dataset?.seed_s)}. Durée totale du run : ${s(kv.run?.total_s)}.

## Mise en place, sauvegarde, restauration (scénario évaluateur : TRUNCATE des tables produit + DROP SCHEMA pgboss)

| Candidat | Conteneurs | Lignes de config | Sauvegarde | Taille | Restauration (1 commande) | Code retour | Données identiques (comptes + md5) | pg-boss refonctionne | Écriture postérieure à la sauvegarde conservée | PITR démontré |
|---|---|---|---|---|---|---|---|---|---|---|
${rows(['containers', 'config_loc', 'backup_s', 'backup_bytes', 'restore_s', 'restore_exit', 'restore_data_identical', 'product_pgboss_fetch_ok', 'write_after_backup_kept', 'pitr_demonstrated'], (k, v) =>
  k.endsWith('_s') ? s(v) : k.endsWith('_bytes') ? mb(v) : typeof v === 'boolean' ? yn(v) : v ?? '—')}

Physique : taille = dépôt complet (sauvegarde de base + WAL archivés pendant le seed) ; base seule : ${order.filter(physical).map((c) => `${label[c]} ${mb(cands[c]?.backup_base_bytes)}`).join(', ')}.

## Perte de données mesurée (crash : écritures 1/s, puis conteneur tué ET volume supprimé, restauration « dernier état »)

| Candidat | Écritures pendant la fenêtre | Survivantes après restauration | Fenêtre perdue | Restauration | Code retour |
|---|---|---|---|---|---|
${rows(['crash_markers_written', 'crash_markers_survived', 'crash_data_loss_window_s', 'crash_restore_s', 'crash_restore_exit'], (k, v) => (v === undefined ? 'non mesuré' : k.endsWith('_s') ? s(v) : v))}

## Planification, stockage, jetons

| Candidat | Sauvegarde planifiée observée | Attente | Témoin en clair trouvé (grep) | Jeton connu en clair trouvé | Jetons uniquement chiffrés |
|---|---|---|---|---|---|
${rows(['scheduled_backup_observed', 'scheduled_backup_wait_s', 'grep_control_hits', 'grep_token_plaintext_hits', 'tokens_ciphertext_only'], (k, v) => (k.endsWith('_s') ? s(v) : typeof v === 'boolean' ? yn(v) : v ?? '—'))}

## Versions

${Object.entries(kv.versions ?? {}).map(([k, v]) => `- ${k} : \`${v}\``).join('\n')}
`;
writeFileSync('results/RESULTS.md', md);
console.log(md);
