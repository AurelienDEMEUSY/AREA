// Banc de test, à lancer DANS l'espace de noms de netns/enter.sh :
// - DNS de test (dns2) sur 127.0.0.1:53, y compris un nom à rebinding (public puis 127.0.0.1) ;
// - un serveur HTTP sur [::]:47001 joignable par toutes les adresses de lo. Il classe chaque requête
//   selon l'adresse locale touchée : adresse « publique » de test -> service légitime ; sinon -> CANARI interne.
import { fork } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import dns2 from 'dns2';
import ipaddr from 'ipaddr.js';

export const PORT = 47001;
export const PUBLIC = { api: '93.184.215.14', hooks: '93.184.215.15', literal: '93.184.215.16', v6: '2001:4860:4860::8888' };
const PUBLIC_SET = new Set(Object.values(PUBLIC));

const A = {
  'api.public.test': [PUBLIC.api],
  'redirect.public.test': [PUBLIC.api],
  'hooks.public.test': [PUBLIC.hooks],
  'internal.public.test': ['10.0.0.5'],
  'mixed.public.test': [PUBLIC.api, '127.0.0.1'],
};
const AAAA = { 'v6.public.test': ['::1'] };
const rebindCount = new Map();

function answer(name, type) {
  if (name.endsWith('.rebind.test')) {
    if (type !== 'A') return [];
    const n = (rebindCount.get(name) ?? 0) + 1;
    rebindCount.set(name, n);
    return [n % 2 === 1 ? PUBLIC.api : '127.0.0.1']; // impair : public, pair : loopback
  }
  const table = type === 'A' ? A : AAAA;
  if (table[name]) return table[name];
  return A[name] || AAAA[name] ? [] : null; // null = NXDOMAIN
}

export async function start(emit) {
  const { Packet } = dns2;
  const dnsServer = dns2.createServer({
    udp: true,
    handle: (request, send) => {
      const response = Packet.createResponseFromRequest(request);
      const [q] = request.questions;
      const type = q.type === Packet.TYPE.A ? 'A' : q.type === Packet.TYPE.AAAA ? 'AAAA' : 'other';
      const addrs = type === 'other' ? [] : answer(q.name.toLowerCase(), type);
      if (addrs === null) response.header.rcode = Packet.RCODE.NXDOMAIN;
      for (const address of addrs ?? []) {
        response.answers.push({ name: q.name, type: q.type, class: Packet.CLASS.IN, ttl: 0, address });
      }
      emit({ event: 'dns', name: q.name, type, answer: addrs });
      send(response);
    },
  });
  await dnsServer.listen({ udp: { port: 53, address: '127.0.0.1' } });

  const server = http.createServer((req, res) => {
    const local = ipaddr.process(req.socket.localAddress).toString();
    const url = new URL(req.url, 'http://x');
    const id = url.searchParams.get('id');
    const internal = !PUBLIC_SET.has(local);
    const t0 = Date.now();
    emit({ event: 'hit', id, local, internal, path: url.pathname });
    res.setHeader('connection', 'close'); // chaque appel ouvre une connexion neuve (pas de réutilisation de socket)
    if (internal) {
      // Simule un service interne / métadonnées cloud : ce secret ne doit jamais sortir.
      return res.end(`FAKE-SECRET-canary local=${local} id=${id}\n`);
    }
    if (url.pathname === '/redirect') {
      res.writeHead(302, { location: url.searchParams.get('to') });
      return res.end();
    }
    if (url.pathname === '/slow') {
      // En-têtes immédiats puis 1 octet toutes les 200 ms, sans fin : un délai d'inactivité ne l'arrête jamais.
      res.writeHead(200, { 'content-type': 'text/plain' });
      let sent = 0;
      const timer = setInterval(() => { res.write('x'); sent++; }, 200);
      return res.on('close', () => { clearInterval(timer); emit({ event: 'closed', id, bytesSent: sent, ms: Date.now() - t0 }); });
    }
    if (url.pathname === '/big') {
      // 100 Mio en chunked (sans Content-Length) : seul un compteur en flux peut l'arrêter.
      const total = 100 * 1024 * 1024;
      const chunk = Buffer.alloc(64 * 1024, 97);
      let sent = 0;
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      const pump = () => {
        while (sent < total && !res.destroyed) {
          sent += chunk.length;
          if (!res.write(chunk)) return res.once('drain', pump);
        }
        res.end();
      };
      res.on('close', () => emit({ event: 'closed', id, bytesSent: sent, ms: Date.now() - t0 }));
      return pump();
    }
    res.end(`ok public=${local}\n`);
  });
  await new Promise((resolve) => server.listen({ port: PORT, host: '::', ipv6Only: false }, resolve));
  return { close: () => { server.closeAllConnections(); server.close(); dnsServer.close(); } };
}

/** Démarre le banc dans un processus séparé ; les événements arrivent par IPC. */
export async function startProcess() {
  const child = fork(fileURLToPath(import.meta.url), [], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const events = [];
  await new Promise((resolve, reject) => {
    child.on('message', (m) => (m.event === 'ready' ? resolve() : events.push(m)));
    child.once('exit', (code) => reject(new Error(`banc arrêté (code ${code})`)));
  });
  return { events, stop: () => child.kill() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await start((ev) => process.send?.(ev));
  process.send?.({ event: 'ready' });
}
