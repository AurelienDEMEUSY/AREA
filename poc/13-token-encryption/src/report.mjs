// Agrège local.json + pg.json + tests.txt -> results/results.json et results/RESULTS.md
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const dir = new URL('../results/', import.meta.url);
const readJson = (f) => (existsSync(new URL(f, dir)) ? JSON.parse(readFileSync(new URL(f, dir), 'utf8')) : { error: `${f} absent (étape échouée)` });
const local = readJson('local.json');
const pgr = readJson('pg.json');
const testsTxt = existsSync(new URL('tests.txt', dir)) ? readFileSync(new URL('tests.txt', dir), 'utf8') : '';
const versions = Object.fromEntries(['sodium-native', '@noble/ciphers', 'pg'].map((p) => [p, JSON.parse(readFileSync(new URL(`../node_modules/${p}/package.json`, import.meta.url), 'utf8')).version]));
const tests = { pass: Number(/ℹ pass (\d+)/.exec(testsTxt)?.[1] ?? NaN), fail: Number(/ℹ fail (\d+)/.exec(testsTxt)?.[1] ?? NaN) };
const results = { date: new Date().toISOString(), node: process.version, openssl: process.versions.openssl, versions, tests, local, pg: pgr };
writeFileSync(new URL('results.json', dir), JSON.stringify(results, null, 2));

const fr = (n) => Number(n).toLocaleString('fr-FR');
const tam = (r) => Object.entries(r).map(([k, s]) => `${k} ${s.detected}/${s.bytes}${s.silentlyCorrupted ? ` (${s.silentlyCorrupted} corrompus en silence)` : ''}`).join(' ; ');
let md = `# Résultats PoC 13 — chiffrement des jetons au repos\n\nGénéré le ${results.date} — Node ${process.version}, OpenSSL ${process.versions.openssl}, ${pgr.postgres ?? 'PostgreSQL : ' + pgr.error}\n\n`;
md += `Versions : ${Object.entries(versions).map(([k, v]) => `${k}@${v}`).join(', ')}\n\nTests node:test : **${tests.pass} réussis, ${tests.fail} échoués**\n\n`;
md += `## Altération, échange de lignes, débit (jeton de ${local.tokenBytes} octets)\n\n| Chiffrement | Aller-retour | Octets altérés détectés par zone | Échange entre lignes détecté | Surcoût (octets) | Chiffrement ops/s | Déchiffrement ops/s |\n|---|---|---|---|---|---|---|\n`;
for (const r of local.results ?? []) md += `| ${r.cipher} | ${r.roundTrip ? 'oui' : 'NON'} | ${tam(r.tamper.regions)} | ${r.swapBetweenRows.detected ? `oui (${r.swapBetweenRows.error})` : `**non** (déchiffré : ${r.swapBetweenRows.decryptedAs})`} | ${r.envelopeOverheadBytes} | ${fr(r.encryptOpsPerSec)} | ${fr(r.decryptOpsPerSec)} |\n`;
if (pgr.pgcrypto) {
  const p = pgr.pgcrypto;
  md += `| pgcrypto pgp_sym_encrypt (aes256) | ${p.roundTrip ? 'oui' : 'NON'} | ${p.tamper.detected}/${p.tamper.bytes} (${p.tamper.silentlyCorrupted} corrompus en silence, ${p.tamper.acceptedUnchanged} acceptés sans effet) | ${p.swapBetweenRows.detected ? 'oui' : `**non** (ligne 2 → ${p.swapBetweenRows.row2DecryptsTo})`} | — | ${fr(p.throughput.serverEncryptOpsPerSec)} (serveur) | ${fr(p.throughput.serverDecryptOpsPerSec)} (serveur) ; ${fr(p.throughput.clientRoundTripDecryptOpsPerSec)} (aller-retour client) |\n`;
  md += `\n## pgcrypto : la clé fuit-elle ? (log_statement=${pgr.log_statement})\n\n| Observation | Résultat |\n|---|---|\n| Lignes du journal serveur contenant la clé passée **en paramètre** | ${p.keyInServerLog.parameterizedKeyLines} |\n| Lignes du journal serveur contenant la clé **en littéral** | ${p.keyInServerLog.literalKeyLines} |\n| Lignes du journal contenant le jeton en clair | ${p.keyInServerLog.tokenPlaintextLines} |\n| Clé dans pg_stat_statements (paramètre / littéral) | ${p.keyInPgStatStatements.parameterized} / ${p.keyInPgStatStatements.literal} |\n\nExtraits (clé et jeton tronqués) :\n\n\`\`\`\n${p.keyInServerLog.examples.join('\n')}\n\`\`\`\n\npg_stat_statements (normalisé) :\n\n\`\`\`\n${p.keyInPgStatStatements.sample.join('\n')}\n\`\`\`\n`;
}
if (pgr.rotation) {
  const r = pgr.rotation;
  md += `\n## Rotation de clé v1 → v2 (AES-256-GCM, ${r.rows} lignes)\n\n| Mesure | Valeur |\n|---|---|\n| Avant | ${JSON.stringify(r.before)} |\n| Après | ${JSON.stringify(r.after)} |\n| Lignes rechiffrées / lots | ${r.rotated} / ${r.batches} en ${r.rotationMs} ms |\n| Lectures concurrentes pendant la migration (échecs) | ${r.duringMigration.reads} (${r.duringMigration.readFailures}) |\n| Insertions concurrentes en v2 | ${r.duringMigration.concurrentInsertsV2} |\n| Ligne v1 lue avec un trousseau v2 seul, AVANT rotation | ${r.v1RowWithKeyringV2Only_beforeRotation} |\n| Après rotation, trousseau v2 seul : lignes vérifiées (échecs) | ${r.afterRotation_keyringV2Only.rowsChecked} (${r.afterRotation_keyringV2Only.failures}) |\n`;
}
if (pgr.dump) {
  md += `\n## Ce que révèle un pg_dump\n\n| Table | Jetons retrouvés en clair dans le dump |\n|---|---|\n| jetons en clair (avant chiffrement) | ${pgr.dump.plaintextTable.tokensFoundInDump}/${pgr.dump.plaintextTable.of} |\n| jetons chiffrés | ${pgr.dump.encryptedTable.tokensFoundInDump}/${pgr.dump.encryptedTable.of} — extrait : \`${pgr.dump.encryptedTable.rowExcerpt}\` |\n`;
}
if (pgr.fullRun) {
  md += `\n## Run AREA complet (5 callbacks OAuth + 5 appels de hook) : grep des journaux\n\nNombre de lignes contenant un jeton émis (clair) ou une de ses enveloppes chiffrées (hex bytea / base64).\n\n| Mode | Appels API OK | Journal appli : clair / hex / base64 | Journal PostgreSQL : clair / hex / base64 | Exemple de ligne trouvée (tronquée) |\n|---|---|---|---|---|\n`;
  const h = (x) => `${x['clair']} / ${x['chiffré (hex bytea)']} / ${x['chiffré (base64)']}`;
  for (const f of pgr.fullRun) md += `| ${f.mode} | ${f.apiCallsOk}/${f.tokensIssued} | ${h(f.appLog.hits)} | ${h(f.postgresLog.hits)} | ${(f.appLog.example ?? f.postgresLog.example ?? '—').replaceAll('|', '\\|')} |\n`;
  md += `\nModes : \`naive\` = contrôle (l'appli journalise les objets bruts) ; \`default\` = journaux applicatifs expurgés, PostgreSQL par défaut avec log_statement=all ; \`hardened\` = idem + \`ALTER ROLE area_app SET log_parameter_max_length = 0\`. Journaux bruts : \`results/logs/\`.\n`;
}
writeFileSync(new URL('RESULTS.md', dir), md);
console.log(md);
