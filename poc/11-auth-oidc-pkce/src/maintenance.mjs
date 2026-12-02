// Signaux de maintenance (registre npm + API GitHub publique), versions installées, LOC d'intégration.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const pkgVersion = (p) => JSON.parse(readFileSync(new URL(`../node_modules/${p}/package.json`, import.meta.url), 'utf8')).version;

export const PACKAGES = ['openid-client', 'passport', 'oidc-provider', 'better-auth', '@auth/core', 'arctic', '@nestjs/core', '@nestjs/throttler', 'rate-limiter-flexible', 'express-session'];

async function npmSignals(p) {
  const installed = pkgVersion(p);
  try {
    const doc = await (await fetch(`https://registry.npmjs.org/${p.replace('/', '%2f')}`)).json();
    const yearAgo = Date.now() - 365 * 864e5;
    const stable = Object.entries(doc.time).filter(([v, t]) => /^\d+\.\d+\.\d+$/.test(v) && Date.parse(t) > yearAgo);
    const dl = await (await fetch(`https://api.npmjs.org/downloads/point/last-week/${p}`)).json();
    const repo = (doc.repository?.url ?? '').match(/github\.com[/:]([^/]+\/[^/.#]+)/)?.[1];
    let gh = null;
    if (repo) {
      // gh CLI authentifié si présent (l'API publique anonyme est limitée à 60 req/h), sinon fetch anonyme
      const viaGh = spawnSync('gh', ['api', `repos/${repo}`], { encoding: 'utf8' });
      const j = viaGh.status === 0 ? JSON.parse(viaGh.stdout) : await fetch(`https://api.github.com/repos/${repo}`, { headers: { 'user-agent': 'poc-script' } }).then((r) => (r.ok ? r.json() : { error: `HTTP ${r.status}` }));
      gh = j.error ? { repo, error: j.error } : { repo, archived: j.archived, pushedAt: j.pushed_at, openIssues: j.open_issues_count, stars: j.stargazers_count };
    }
    return { package: p, installed, installedReleaseDate: doc.time[installed], latest: doc['dist-tags'].latest, stableReleasesLast12Months: stable.length, weeklyDownloads: dl.downloads, deprecated: Boolean(doc.versions[installed]?.deprecated), github: gh };
  } catch (e) {
    return { package: p, installed, error: e.message };
  }
}

export function integrationLoc(file) {
  const src = readFileSync(new URL(`./clients/${file}`, import.meta.url), 'utf8');
  const part = src.slice(src.indexOf('// --- intégration ---'), src.indexOf('// --- fin intégration ---'));
  return part.split('\n').slice(1).filter((l) => l.trim() && !l.trim().startsWith('//')).length;
}

export async function runMaintenance() {
  const out = [];
  for (const p of PACKAGES) out.push(await npmSignals(p));
  return out;
}
