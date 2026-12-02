import { getWorkflow } from '../gen/orval/api';

const ok = await getWorkflow('wf_1');
const ko = await getWorkflow('missing');
// result is a union discriminated by status: data is ErrorOutput when status === 404
console.log(JSON.stringify({ name: ok.status === 200 ? ok.data.name : undefined, status404: ko.status, message: ko.status === 404 ? ko.data.message : undefined }));
