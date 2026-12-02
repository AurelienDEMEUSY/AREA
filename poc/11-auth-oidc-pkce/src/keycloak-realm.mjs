// Génère le realm Keycloak importé au démarrage (keycloak/realm-area.json). Secrets de test uniquement.
import { CLIENT_SECRET, MOBILE_REDIRECT, redirectUris, USER } from './config.mjs';

const pkce = { 'pkce.code.challenge.method': 'S256' };
const web = (clientId, uris) => ({
  clientId, enabled: true, protocol: 'openid-connect', publicClient: false, secret: CLIENT_SECRET,
  clientAuthenticatorType: 'client-secret', standardFlowEnabled: true, directAccessGrantsEnabled: false,
  implicitFlowEnabled: false, redirectUris: uris, webOrigins: [], attributes: pkce,
});
export const realm = {
  realm: 'area', enabled: true,
  users: [{ username: USER.username, enabled: true, email: USER.email, emailVerified: true, firstName: 'Alice', lastName: 'Test',
    credentials: [{ type: 'password', value: USER.password, temporary: false }] }],
  clients: [
    web('area-web', redirectUris),
    web('area-web-post', redirectUris),
    // Mauvaise configuration volontaire : joker, pour comparer avec la liste exacte
    web('area-web-wildcard', ['https://app.example.com/*']),
    { clientId: 'area-mobile', enabled: true, protocol: 'openid-connect', publicClient: true, standardFlowEnabled: true,
      directAccessGrantsEnabled: false, redirectUris: [MOBILE_REDIRECT], attributes: pkce },
  ],
};
if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(realm, null, 2));
