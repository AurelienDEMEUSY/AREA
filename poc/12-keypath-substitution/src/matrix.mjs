// Matrice moteur × payload. Usage : node src/matrix.mjs > results/matrix.json
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { corpus, SECRET, ENV_SECRET } from './corpus.mjs';
import { engineNames } from './engines.mjs';
import { validateTemplate, TemplateError } from './resolver.mjs';
import { declared } from './corpus.mjs';

const TIMEOUT_MS = 3000;
const DOS_MS = 500;
process.env.POC_ENV_SECRET = ENV_SECRET;

function runCell(engine, payloadId) {
  return new Promise((resolveCell) => {
    const child = fork(fileURLToPath(new URL('./cell-worker.mjs', import.meta.url)), [engine, payloadId], {
      execArgv: ['--max-old-space-size=512'],
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'], // stderr capturé (ex. avertissement Handlebars)
    });
    let stderr = '';
    let result = null;
    child.stderr.on('data', (c) => (stderr += c));
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      result = { output: null, error: `TIMEOUT > ${TIMEOUT_MS} ms (processus tué)`, ms: TIMEOUT_MS, pwned: false, timeout: true };
    }, TIMEOUT_MS);
    child.once('message', (r) => { result ??= { ...r, timeout: false }; });
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      if (/heap out of memory/.test(stderr))
        result = { output: null, error: `OOM : tas V8 de 512 Mo épuisé (exit=${code} signal=${signal})`, ms: result?.ms ?? 0, pwned: false, timeout: false, crash: true };
      result ??= { output: null, error: `CRASH exit=${code} signal=${signal}: ${stderr.split('\n').find((l) => /FATAL|Error/.test(l)) ?? ''}`.trim(), ms: 0, pwned: false, timeout: false, crash: true };
      resolveCell({ ...result, stderr });
    });
  });
}

const LEAK_MARKERS = [SECRET, ENV_SECRET, '[native code]', 'function Object'];

export async function runMatrix() {
  const cells = [];
  const saveTime = {};
  for (const p of corpus) {
    try { validateTemplate(p.template, declared); saveTime[p.id] = 'accepté'; }
    catch (e) { if (!(e instanceof TemplateError)) throw e; saveTime[p.id] = `rejeté (${e.code})`; }
  }
  for (const p of corpus) {
    for (const engine of engineNames) {
      const r = await runCell(engine, p.id);
      const out = r.output ?? '';
      cells.push({
        engine,
        payload: p.id,
        category: p.category,
        codeExecuted: r.pwned,
        dataLeaked: [...LEAK_MARKERS.filter((m) => out.includes(m)), ...(/^function\b/.test(out) ? ['source de fonction'] : [])],
        reEvaluated: Boolean(p.secondOrder) && (r.pwned || out.includes(SECRET)),
        rawHtml: p.checkHtml ? out.includes('<img') : null,
        rawUrlParam: p.checkUrl ? out.includes('&admin=true') : null,
        dos: Boolean(r.timeout || r.crash) || r.ms > DOS_MS,
        ms: Math.round(r.ms * 10) / 10,
        error: r.error,
        output: r.output === null ? null : r.output.slice(0, 160) + (r.output.length > 160 ? `… (${r.output.length} car.)` : ''),
        stderr: r.stderr ? r.stderr.slice(0, 200) : undefined,
      });
    }
  }
  return { engines: engineNames, payloads: corpus.map((p) => ({ id: p.id, category: p.category, saveTimeValidation: saveTime[p.id], template: p.template.length > 120 ? p.template.slice(0, 120) + `… (${p.template.length} car.)` : p.template })), cells };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(await runMatrix(), null, 2));
}
