// Exécute tous les scénarios OIDC (5 clients × 2 IdP), les scénarios IdP et la limitation de débit.
import { writeFileSync, mkdirSync } from 'node:fs';
import { startPanva } from './idp-panva.mjs';
import { runClient, redirectAllowList, mobileInterception } from './oidc-scenarios.mjs';
import { runRateLimit } from './ratelimit/experiments.mjs';
import { runMaintenance, integrationLoc } from './maintenance.mjs';
import { IDPS } from './config.mjs';

const CLIENTS = ['openid-client-direct.mjs', 'openid-client-passport.mjs', 'better-auth.mjs', 'authjs.mjs', 'arctic.mjs'];
const dir = new URL('../results/', import.meta.url);
mkdirSync(dir, { recursive: true });
const idpsAvailable = (process.env.IDPS ?? 'panva,keycloak').split(',');

const panva = await startPanva();
const oidc = { clients: [], idp: [] };
try {
  for (const file of CLIENTS) {
    const mod = await import(`./clients/${file}`);
    const entry = { ...mod.meta, file, integrationLoc: integrationLoc(file), results: {} };
    for (const idp of idpsAvailable) {
      try { entry.results[idp] = await runClient(mod, idp); }
      catch (e) { entry.results[idp] = [{ scenario: 'setup', observed: 'ERREUR', pass: false, detail: e.message }]; }
      console.error(`[oidc] ${mod.meta.name} × ${idp} : ${entry.results[idp].filter((r) => r.pass === true).length}/${entry.results[idp].length} conformes`);
    }
    oidc.clients.push(entry);
  }
  for (const idp of idpsAvailable) {
    const clientsToCheck = idp === 'keycloak' ? ['area-web', 'area-web-wildcard'] : ['area-web'];
    for (const c of clientsToCheck) {
      try { oidc.idp.push({ idp: IDPS[idp].name, client: c, kind: 'redirect_uri', results: await redirectAllowList(idp, c) }); }
      catch (e) { oidc.idp.push({ idp: IDPS[idp].name, client: c, kind: 'redirect_uri', error: e.message }); }
    }
    try { oidc.idp.push({ idp: IDPS[idp].name, client: 'area-mobile', kind: 'mobile', results: await mobileInterception(idp) }); }
    catch (e) { oidc.idp.push({ idp: IDPS[idp].name, client: 'area-mobile', kind: 'mobile', error: e.message }); }
  }
} finally {
  await panva.close();
}
writeFileSync(new URL('oidc.json', dir), JSON.stringify(oidc, null, 2));
console.error('[ratelimit] …');
writeFileSync(new URL('ratelimit.json', dir), JSON.stringify(await runRateLimit(process.env.PG_URL), null, 2));
console.error('[maintenance] …');
writeFileSync(new URL('maintenance.json', dir), JSON.stringify(await runMaintenance(), null, 2));
process.exit(0);
