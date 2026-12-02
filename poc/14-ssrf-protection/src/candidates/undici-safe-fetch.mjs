// (5) Conception recommandée : undici Agent + connect/lookup gardés + règles de src/safe-fetch.mjs.
import { safeFetch } from '../safe-fetch.mjs';

export default async function call(url, { signal, onBlocked }) {
  const res = await safeFetch(url, { signal, onBlocked });
  return { status: res.status, body: res.body };
}
