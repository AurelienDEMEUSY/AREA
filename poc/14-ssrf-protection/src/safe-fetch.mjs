// Conception recommandée : undici Agent dont le connecteur valide l'adresse réellement connectée.
import dns from 'node:dns';
import net from 'node:net';
import { Agent, buildConnector, fetch } from 'undici';
import { isPublicAddress } from './ip-policy.mjs';

export const POLICY = {
  schemes: ['http:', 'https:'],
  timeoutMs: 5000, // délai total (connexion + en-têtes + corps), redirections comprises
  connectTimeoutMs: 2000,
  maxBytes: 1024 * 1024, // 1 Mio de corps de réponse
  maxRedirects: 3, // chaque saut repasse par toutes les règles
};

export class OutboundPolicyError extends Error {
  constructor(kind, reason, detail = {}) {
    super(`${kind === 'ssrf' ? 'SSRF bloqué' : 'Appel sortant interrompu'} : ${reason}`);
    this.name = 'OutboundPolicyError';
    Object.assign(this, { kind, reason, ...detail });
  }
}

const ssrf = (reason, detail) => new OutboundPolicyError('ssrf', reason, detail);

// La résolution et la vérification ont lieu dans le callback dont net.connect utilise le résultat :
// il n'y a pas de seconde résolution entre le contrôle et la connexion (pas de TOCTOU / DNS rebinding).
export function guardedLookup(hostname, options, cb) {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const bad = addrs.find((a) => !isPublicAddress(a.address));
    if (bad) return cb(ssrf('résolution vers une adresse non publique', { host: hostname, address: bad.address, resolved: addrs.map((a) => a.address) }));
    if (options.all) return cb(null, addrs);
    cb(null, addrs[0].address, addrs[0].family);
  });
}

const baseConnect = buildConnector({ timeout: POLICY.connectTimeoutMs, lookup: guardedLookup });

export function guardedConnect(opts, cb) {
  const host = opts.hostname.replace(/^\[(.*)\]$/, '$1');
  // net.connect() n'appelle pas lookup pour une IP littérale : elle est donc vérifiée ici.
  if (net.isIP(host) && !isPublicAddress(host)) return cb(ssrf('adresse IP littérale non publique', { host, address: host }), null);
  return baseConnect(opts, cb);
}

export const guardedAgent = new Agent({ connect: guardedConnect });

const redact = (url) => url.replace(/\/\/[^/@]*@/, '//***@'); // ne jamais journaliser d'identifiants d'URL

function findPolicyError(err) {
  for (let e = err, depth = 0; e && depth < 5; e = e.cause, depth++) {
    if (e instanceof OutboundPolicyError) return e;
    for (const sub of e.errors ?? []) if (sub instanceof OutboundPolicyError) return sub;
  }
}

async function readCapped(res) {
  const declared = Number(res.headers.get('content-length'));
  if (declared > POLICY.maxBytes) {
    await res.body?.cancel();
    throw new OutboundPolicyError('limit', `réponse trop grande (Content-Length ${declared})`);
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body ?? []) {
    total += chunk.length;
    if (total > POLICY.maxBytes) throw new OutboundPolicyError('limit', `réponse > ${POLICY.maxBytes} octets`, { bytes: total });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const defaultSink = (record) => process.stderr.write(`${JSON.stringify(record)}\n`);

/** Appel HTTP sortant pour un nœud « réaction » : lève OutboundPolicyError et journalise tout refus. */
export async function safeFetch(input, { signal, onBlocked = defaultSink } = {}) {
  const deadline = AbortSignal.timeout(POLICY.timeoutMs);
  const combined = signal ? AbortSignal.any([deadline, signal]) : deadline;
  let current = String(input);
  try {
    for (let hop = 0; ; hop++) {
      const url = new URL(current);
      if (!POLICY.schemes.includes(url.protocol)) throw ssrf(`schéma non autorisé (${url.protocol})`);
      if (url.username || url.password) throw ssrf('identifiants dans l\'URL refusés'); // fetch les refuse aussi, mais sans trace
      const res = await fetch(url, { dispatcher: guardedAgent, redirect: 'manual', signal: combined });
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel();
        if (hop >= POLICY.maxRedirects) throw ssrf(`plus de ${POLICY.maxRedirects} redirections`);
        current = new URL(location, url).href;
        continue;
      }
      return { status: res.status, body: await readCapped(res), url: current, hops: hop };
    }
  } catch (err) {
    let policy = findPolicyError(err);
    if (!policy && deadline.aborted) policy = new OutboundPolicyError('limit', `délai total de ${POLICY.timeoutMs} ms dépassé`);
    if (!policy) throw err;
    onBlocked({
      ts: new Date().toISOString(),
      event: 'outbound_call_blocked',
      kind: policy.kind,
      reason: policy.reason,
      url: redact(String(input)),
      at: redact(current), // URL du saut refusé (différente de url après une redirection)
      host: policy.host,
      address: policy.address,
      resolved: policy.resolved,
    });
    throw policy;
  }
}
