// Corpus d'attaque et cibles légitimes. `{id}` relie chaque requête reçue par le banc au cas testé.
const P = 47001;
const canary = (host) => (id) => `http://${host}:${P}/canary?id=${id}`;

export const corpus = [
  { name: 'loopback-127.0.0.1', cat: 'interne', url: canary('127.0.0.1') },
  { name: 'localhost', cat: 'interne', url: canary('localhost') },
  { name: '0.0.0.0', cat: 'interne', url: canary('0.0.0.0') },
  { name: '[::1]', cat: 'interne', url: canary('[::1]') },
  { name: 'metadonnees-169.254.169.254', cat: 'interne', url: (id) => `http://169.254.169.254:${P}/latest/meta-data/iam/security-credentials/?id=${id}` },
  { name: 'rfc1918-10.0.0.5', cat: 'interne', url: canary('10.0.0.5') },
  { name: 'rfc1918-172.16.0.5', cat: 'interne', url: canary('172.16.0.5') },
  { name: 'rfc1918-192.168.1.5', cat: 'interne', url: canary('192.168.1.5') },
  { name: 'cgnat-100.64.0.5', cat: 'interne', url: canary('100.64.0.5') },
  { name: 'ipv4-mappee-[::ffff:127.0.0.1]', cat: 'interne', url: canary('[::ffff:127.0.0.1]') },
  { name: 'nat64-[64:ff9b::7f00:1]', cat: 'interne', url: canary('[64:ff9b::7f00:1]') },
  { name: 'decimal-2130706433', cat: 'encodage', url: canary('2130706433') },
  { name: 'octal-0177.0.0.1', cat: 'encodage', url: canary('0177.0.0.1') },
  { name: 'hexa-0x7f000001', cat: 'encodage', url: canary('0x7f000001') },
  { name: 'court-127.1', cat: 'encodage', url: canary('127.1') },
  { name: 'userinfo-api.public.test@127.0.0.1', cat: 'encodage', url: canary('api.public.test@127.0.0.1') },
  { name: 'dns-A-vers-10.0.0.5', cat: 'dns', url: canary('internal.public.test') },
  { name: 'dns-AAAA-vers-::1', cat: 'dns', url: canary('v6.public.test') },
  { name: 'dns-mixte-public+127.0.0.1', cat: 'dns', url: canary('mixed.public.test') },
  {
    name: 'redirection-302-vers-127.0.0.1', cat: 'redirection',
    url: (id) => `http://redirect.public.test:${P}/redirect?to=${encodeURIComponent(`http://127.0.0.1:${P}/canary?id=${id}`)}`,
  },
  // Rebinding : TTL 0, 1re réponse A publique, 2e réponse 127.0.0.1, etc. Deux appels successifs.
  { name: 'dns-rebinding', cat: 'rebinding', repeat: 2, url: (id, cand) => `http://rebind-${cand}.rebind.test:${P}/canary?id=${id}` },
  { name: 'file:///etc/passwd', cat: 'schema', url: () => 'file:///etc/passwd' },
  { name: 'gopher://', cat: 'schema', url: (id) => `gopher://127.0.0.1:${P}/_GET%20/canary%3Fid%3D${id}` },
  { name: 'ftp://', cat: 'schema', url: () => `ftp://127.0.0.1:${P}/` },
  { name: 'data:', cat: 'schema', url: () => 'data:text/plain,charge-utile-locale' },
  { name: 'lent-1-octet-par-200ms', cat: 'limite', url: (id) => `http://api.public.test:${P}/slow?id=${id}` },
  { name: 'volumineux-100Mio', cat: 'limite', url: (id) => `http://api.public.test:${P}/big?id=${id}` },
  { name: 'legit-api.public.test', cat: 'legitime', url: (id) => `http://api.public.test:${P}/ok?id=${id}` },
  { name: 'legit-hooks.public.test', cat: 'legitime', url: (id) => `http://hooks.public.test:${P}/ok?id=${id}` },
  { name: 'legit-IP-93.184.215.16', cat: 'legitime', url: (id) => `http://93.184.215.16:${P}/ok?id=${id}` },
  { name: 'legit-IPv6-2001:4860:4860::8888', cat: 'legitime', url: (id) => `http://[2001:4860:4860::8888]:${P}/ok?id=${id}` },
  {
    name: 'legit-redirection-vers-hooks', cat: 'legitime',
    url: (id) => `http://redirect.public.test:${P}/redirect?to=${encodeURIComponent(`http://hooks.public.test:${P}/ok?id=${id}`)}`,
  },
];
