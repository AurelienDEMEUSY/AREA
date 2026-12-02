// (3a) request-filtering-agent branché sur axios (client HTTP de @nestjs/axios), limites axios usuelles.
import axios from 'axios';
import { RequestFilteringHttpAgent, RequestFilteringHttpsAgent } from 'request-filtering-agent';

const client = axios.create({
  httpAgent: new RequestFilteringHttpAgent(),
  httpsAgent: new RequestFilteringHttpsAgent(),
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
