import { AppApi, Configuration, ResponseError } from '../gen/openapi-generator';

const api = new AppApi(new Configuration({ basePath: 'http://127.0.0.1:44050' }));
const ok = await api.getWorkflow({ id: 'wf_1' });
let status404: number | undefined;
let message: string | undefined;
try {
  await api.getWorkflow({ id: 'missing' });
} catch (e) {
  // error body is not typed: ResponseError only exposes the raw Response
  if (e instanceof ResponseError) { status404 = e.response.status; message = (await e.response.json()).message; }
}
console.log(JSON.stringify({ name: ok.name, status404, message }));
