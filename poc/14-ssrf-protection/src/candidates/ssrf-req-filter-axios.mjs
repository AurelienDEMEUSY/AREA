// (4) ssrf-req-filter branché sur axios, mêmes limites axios que (3a).
import axios from 'axios';
import ssrfFilter from 'ssrf-req-filter';

const client = axios.create({
  httpAgent: ssrfFilter('http://'),
  httpsAgent: ssrfFilter('https://'),
  timeout: 5000,
  maxContentLength: 1024 * 1024,
  responseType: 'arraybuffer',
  proxy: false,
  validateStatus: () => true,
});

export default async function call(url, { signal }) {
  const res = await client.get(url, { signal });
  return { status: res.status, body: Buffer.from(res.data) };
}
