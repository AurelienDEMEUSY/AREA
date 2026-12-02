import { getWorkflow } from '../gen/kubb/clients/getWorkflow';

const ok = await getWorkflow({ path: { id: 'wf_1' } });
const ko = await getWorkflow({ path: { id: 'missing' }, throwOnError: false });
// without throwOnError the result is a union narrowed by status; the 404 error is ErrorOutput | EmptyErrorBody (body may be absent)
console.log(JSON.stringify({ name: ok.data.name, status404: ko.status, message: ko.status === 404 && 'message' in ko.error ? ko.error.message : undefined }));
