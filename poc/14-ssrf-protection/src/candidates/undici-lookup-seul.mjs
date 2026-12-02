// (5c) Piège : Agent undici avec seulement connect.lookup (pas de contrôle des IP littérales).
import { Agent, fetch } from 'undici';
import { guardedLookup } from '../safe-fetch.mjs';

const agent = new Agent({ connect: { lookup: guardedLookup } });

export default async function call(url, { signal }) {
  const res = await fetch(url, { dispatcher: agent, signal });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}
