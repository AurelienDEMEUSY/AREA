import { client } from '../gen/hey-api/client.gen';
import { getWorkflow } from '../gen/hey-api/sdk.gen';

client.setConfig({ baseUrl: 'http://127.0.0.1:44050' });
const ok = await getWorkflow({ path: { id: 'wf_1' } });
const ko = await getWorkflow({ path: { id: 'missing' } });
// ko.error is typed from the 404 response schema (ErrorOutput)
console.log(JSON.stringify({ name: ok.data?.name, status404: ko.response?.status, message: ko.error?.message }));
