import createClient from 'openapi-fetch';
import type { paths } from '../gen/openapi-typescript/schema';

const api = createClient<paths>({ baseUrl: 'http://127.0.0.1:44050' });
const ok = await api.GET('/workflows/{id}', { params: { path: { id: 'wf_1' } } });
const ko = await api.GET('/workflows/{id}', { params: { path: { id: 'missing' } } });
// ko.error is typed from the 404 response schema
console.log(JSON.stringify({ name: ok.data?.name, status404: ko.response.status, message: ko.error?.message }));
