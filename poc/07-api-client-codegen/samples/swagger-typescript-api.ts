import { Api, type ErrorOutput, type HttpResponse } from '../gen/swagger-typescript-api/api';

const api = new Api({ baseUrl: 'http://127.0.0.1:44050' });
const ok = await api.workflows.getWorkflow('wf_1');
let status404: number | undefined;
let message: string | undefined;
try {
  await api.workflows.getWorkflow('missing');
} catch (e) {
  // the error type exists (HttpResponse<_, ErrorOutput>) but the thrown value is `unknown`: a cast is required
  const r = e as HttpResponse<unknown, ErrorOutput>;
  status404 = r.status; message = r.error.message;
}
console.log(JSON.stringify({ name: ok.data.name, status404, message }));
