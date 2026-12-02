// Ports 46000-46099 réservés à ce PoC (consigne). Secrets de test uniquement (aucun vrai compte).
export const PORTS = { panva: 46010, keycloak: 46080, direct: 46020, passport: 46021, betterAuth: 46022, authjs: 46023, nestDefault: 46031, nestNamed: 46035, nest1: 46036, nest2: 46037, rlf1: 46033, rlf2: 46034, pg: 46040 };
export const CLIENT_SECRET = 'poc-only-client-secret-0123456789abcdef';
export const ALLOWLISTED = 'https://app.example.com/auth/callback';
export const MOBILE_REDIRECT = 'com.example.area:/oauth2redirect';
export const USER = { username: 'alice', password: 'alice-password', email: 'alice@example.com' };

const h = '127.0.0.1';
export const redirectUris = [
  `http://${h}:${PORTS.direct}/cb`,
  ...['panva', 'keycloak'].flatMap((idp) => [
    `http://${h}:${PORTS.passport}/auth/${idp}/callback`,
    `http://${h}:${PORTS.betterAuth}/api/auth/callback/${idp}`,
    `http://${h}:${PORTS.authjs}/auth/callback/${idp}`,
  ]),
  ALLOWLISTED,
];

export const IDPS = {
  panva: { name: 'oidc-provider (panva)', issuer: `http://${h}:${PORTS.panva}` },
  keycloak: { name: 'Keycloak', issuer: `http://${h}:${PORTS.keycloak}/realms/area` },
};

// Variantes « proches mais invalides » de l'URI autorisée
export const REDIRECT_VARIANTS = [
  { id: 'exacte (contrôle)', uri: ALLOWLISTED, expectAccepted: true },
  { id: 'suffixe de domaine', uri: 'https://app.example.com.evil.com/auth/callback' },
  { id: 'chemin en plus', uri: 'https://app.example.com/auth/callback/extra' },
  { id: 'traversée ../', uri: 'https://app.example.com/auth/callback/../../evil' },
  { id: 'paramètre de requête ajouté', uri: 'https://app.example.com/auth/callback?next=https://evil.com' },
  { id: 'http au lieu de https', uri: 'http://app.example.com/auth/callback' },
  { id: 'userinfo @', uri: 'https://app.example.com@evil.com/auth/callback' },
  { id: 'sous-domaine', uri: 'https://evil.app.example.com/auth/callback' },
  { id: 'port explicite :443', uri: 'https://app.example.com:443/auth/callback' },
  { id: 'casse du domaine', uri: 'https://APP.example.com/auth/callback' },
  { id: 'slash final', uri: 'https://app.example.com/auth/callback/' },
];
