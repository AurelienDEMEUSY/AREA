// (2) Contrôle naïf : on résout le nom, on vérifie l'adresse, puis fetch() résout une seconde fois.
import dns from 'node:dns/promises';
import { isPublicAddress } from '../ip-policy.mjs';

export default async function call(url, { signal }) {
  const { hostname } = new URL(url);
  const { address } = await dns.lookup(hostname.replace(/^\[(.*)\]$/, '$1'));
  if (!isPublicAddress(address)) throw new Error(`SSRF refusé : ${hostname} -> ${address}`);
  const res = await fetch(url, { signal });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}
