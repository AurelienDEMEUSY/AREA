// (3b) Mauvais usage volontaire : request-filtering-agent passé au fetch natif (option `agent`).
import { useAgent } from 'request-filtering-agent';

export default async function call(url, { signal }) {
  const res = await fetch(url, { agent: useAgent(url), signal });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}
