// Agrège oidc.json, ratelimit.json, maintenance.json, tests.txt -> results/results.json et RESULTS.md
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const dir = new URL('../results/', import.meta.url);
const rd = (f) => (existsSync(new URL(f, dir)) ? readFileSync(new URL(f, dir), 'utf8') : null);
const js = (f) => { const t = rd(f); return t ? JSON.parse(t) : { error: `${f} absent (étape échouée)` }; };
const oidc = js('oidc.json'), rl = js('ratelimit.json'), maint = js('maintenance.json');
const testsTxt = rd('tests.txt') ?? '';
const tests = { pass: Number(/ℹ pass (\d+)/.exec(testsTxt)?.[1] ?? NaN), fail: Number(/ℹ fail (\d+)/.exec(testsTxt)?.[1] ?? NaN) };
const keycloakVersion = rd('keycloak-version.txt')?.trim() ?? 'non lancé';
const results = { date: new Date().toISOString(), node: process.version, keycloak: keycloakVersion, tests, oidc, rateLimit: rl, maintenance: maint };
writeFileSync(new URL('results.json', dir), JSON.stringify(results, null, 2));

const cell = (r) => (r ? (r.observed === 'N/A' ? 'N/A' : `${r.pass === false ? '❌ ' : ''}${r.observed}`) : '—');
let md = `# Résultats PoC 11 — OIDC + PKCE et limitation de débit\n\nGénéré le ${results.date} — Node ${process.version} — ${keycloakVersion}\n\nTests node:test : **${tests.pass} réussis, ${tests.fail} échoués**\n\n`;
if (oidc.clients) {
  const idps = Object.keys(oidc.clients[0].results);
  const scen = oidc.clients[0].results[idps[0]].map((r) => r.scenario);
  md += `## Scénarios sur le callback (attendu : S1 accepté, les autres rejetés)\n\n| Scénario | ${oidc.clients.flatMap((c) => idps.map((i) => `${c.name} × ${i}`)).join(' | ')} |\n|---|${oidc.clients.flatMap(() => idps.map(() => '---')).join('|')}|\n`;
  for (const [k, s] of scen.entries()) md += `| ${s} | ${oidc.clients.flatMap((c) => idps.map((i) => cell(c.results[i][k]))).join(' | ')} |\n`;
  md += `\nParamètres envoyés à l'IdP (S1) et LOC d'intégration :\n\n| Client | code_challenge_method | state | nonce | LOC d'intégration (hors tests) |\n|---|---|---|---|---|\n`;
  for (const c of oidc.clients) { const a = c.results[idps[0]][0].authRequest ?? {}; md += `| ${c.name} | ${a.code_challenge_method} | ${a.state ? 'oui' : 'non'} | ${a.nonce ? 'oui' : 'non'} | ${c.integrationLoc} |\n`; }
  md += `\nMotif du rejet (IdP ${idps.at(-1)}) :\n\n| Client | Scénario | Détail |\n|---|---|---|\n`;
  for (const c of oidc.clients) for (const r of c.results[idps.at(-1)].slice(1)) md += `| ${c.name} | ${r.scenario.split(' ')[0]} | ${String(r.detail).replaceAll('|', '/').slice(0, 140)} |\n`;
  md += `\n## Liste d'autorisation des redirect_uri (IdP)\n\nURI enregistrée : \`https://app.example.com/auth/callback\` (+ URI locales du PoC). Client \`area-web-wildcard\` = Keycloak configuré avec \`https://app.example.com/*\`.\n\n| Variante | URI | ${oidc.idp.filter((i) => i.kind === 'redirect_uri').map((i) => `${i.idp} / ${i.client}`).join(' | ')} |\n|---|---|${oidc.idp.filter((i) => i.kind === 'redirect_uri').map(() => '---').join('|')}|\n`;
  const lists = oidc.idp.filter((i) => i.kind === 'redirect_uri');
  for (const [k, v] of (lists[0].results ?? []).entries()) md += `| ${v.variant} | \`${v.uri}\` | ${lists.map((l) => (l.results ? cell(l.results[k]) : l.error)).join(' | ')} |\n`;
  md += `\n## Mobile : client public, schéma privé \`com.example.area:/oauth2redirect\`, code intercepté\n\n| Scénario | ${oidc.idp.filter((i) => i.kind === 'mobile').map((i) => i.idp).join(' | ')} |\n|---|${oidc.idp.filter((i) => i.kind === 'mobile').map(() => '---').join('|')}|\n`;
  const mob = oidc.idp.filter((i) => i.kind === 'mobile');
  for (const [k, s] of (mob[0].results ?? []).entries()) md += `| ${s.scenario} | ${mob.map((m) => (m.results ? `${cell(m.results[k])} (${m.results[k].detail})` : m.error)).join(' | ')} |\n`;
}
if (rl.nestDefault) {
  const hdr = (s) => Object.entries(s.headers).map(([k, v]) => `${k}: ${v}`).join(', ');
  md += `\n## Limitation de débit\n\n### @nestjs/throttler : en-têtes observés (7 requêtes POST /auth/login, limite 5 / 4 s)\n\n| Requête | Non nommé : statut | Non nommé : en-têtes | Nommé (burst + sustained) : statut | Nommé : en-têtes |\n|---|---|---|---|---|\n`;
  for (let i = 0; i < rl.nestDefault.sequence.length; i++) md += `| ${i + 1} | ${rl.nestDefault.sequence[i].status} | ${hdr(rl.nestDefault.sequence[i])} | ${rl.nestNamed.sequence[i].status} | ${hdr(rl.nestNamed.sequence[i])} |\n`;
  md += `| après ${rl.nestDefault.waitedS} s | ${rl.nestDefault.afterWait.status} | | ${rl.nestNamed.afterWait.status} | |\n\nCorps du 429 : \`${rl.nestDefault.sequence[5].body}\`\n\n`;
  md += `### Deux instances, 12 tentatives alternées (limite 5)\n\n| Stockage | Statuts (port:statut) | Tentatives non bloquées |\n|---|---|---|\n`;
  md += `| @nestjs/throttler (mémoire) | ${rl.nestTwoInstances.attempts.map((a) => `${a.port}:${a.status}`).join(' ')} | ${rl.nestTwoInstances.attempts.filter((a) => a.status !== 429).length} |\n`;
  if (rl.rlfPostgres.attempts) {
    md += `| rate-limiter-flexible (PostgreSQL) | ${rl.rlfPostgres.attempts.map((a) => `${a.port}:${a.status}${a.headers['retry-after'] ? `(Retry-After ${a.headers['retry-after']})` : ''}`).join(' ')} | ${rl.rlfPostgres.attempts.filter((a) => a.status !== 429).length} |\n`;
    md += `\nrate-limiter-flexible : après ${rl.rlfPostgres.waitedS} s, login légitime → **${rl.rlfPostgres.afterWait.status}**. Lignes de journal \`login_rate_limited\` : ${rl.rlfPostgres.logs.rateLimitedLines} ; mots de passe retrouvés dans les journaux : **${rl.rlfPostgres.logs.passwordsFoundInLogs}**. Exemple :\n\n\`\`\`\n${rl.rlfPostgres.logs.example}\n\`\`\`\n`;
  } else md += `| rate-limiter-flexible (PostgreSQL) | ÉCHEC : ${rl.rlfPostgres.error} | |\n`;
}
if (Array.isArray(maint)) {
  md += `\n## Versions et signaux de maintenance (registre npm, API GitHub, ${results.date.slice(0, 10)})\n\n| Paquet | Installé | Publié le | Dernière | Versions stables sur 12 mois | Téléchargements / semaine | Dépôt archivé | Dernier push |\n|---|---|---|---|---|---|---|---|\n`;
  for (const m of maint) md += m.error ? `| ${m.package} | ${m.installed} | erreur : ${m.error} |||||\n` : `| ${m.package} | ${m.installed} | ${m.installedReleaseDate?.slice(0, 10)} | ${m.latest} | ${m.stableReleasesLast12Months} | ${m.weeklyDownloads?.toLocaleString('fr-FR')} | ${m.github?.archived ?? '?'} | ${m.github?.pushedAt?.slice(0, 10) ?? m.github?.error ?? '?'} |\n`;
}
writeFileSync(new URL('RESULTS.md', dir), md);
console.log(md);
