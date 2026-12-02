// Worker process: node src/worker.js <candidate> <workerId> <concurrency>  (forked by run.js, killable)
const [cand, id, conc] = process.argv.slice(2);
Object.assign(process.env, { POC_CAND: cand, POC_WORKER: id, POC_CONC: conc });
const { start } = await import(`./${cand}/worker.js`);
const w = await start({ id, conc: Number(conc) });
process.send?.({ ready: true });

process.on('disconnect', () => process.exit(1)); // driver gone: do not linger
process.on('SIGTERM', async () => {
  await Promise.race([w.close(), new Promise((r) => setTimeout(r, 5000))]);
  process.exit(0);
});
