// (5b) Compatibilité : le même Agent undici@8 gardé, passé au fetch natif de Node (undici embarqué), sans autre règle.
import { guardedAgent } from '../safe-fetch.mjs';

export default async function call(url, { signal }) {
  const res = await fetch(url, { dispatcher: guardedAgent, signal });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}
