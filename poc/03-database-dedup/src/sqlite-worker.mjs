// Un thread = une connexion SQLite (WAL). Le thread principal envoie "go" à tous en même temps.
import { parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';

const { path, sql, task, keys, worker, immediate } = workerData;
const d = new DatabaseSync(path);
d.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000; PRAGMA foreign_keys=ON;');
const st = d.prepare(sql);
const won = []; const errors = {};
const err = (e) => { const m = `${e.errcode ?? e.code ?? ''} ${e.message}`.trim().slice(0, 160); errors[m] = (errors[m] ?? 0) + 1; };

parentPort.postMessage({ ready: true });
parentPort.once('message', () => {
  if (task === 'dedup') {
    for (const k of keys) {
      try {
        if (immediate) d.exec('BEGIN IMMEDIATE'); // prend le verrou d'écriture d'emblée : le busy_timeout s'applique
        const w = st.all(k).length === 1;
        if (immediate) d.exec('COMMIT');
        if (w) won.push(k);
      } catch (e) { err(e); if (d.isTransaction) d.exec('ROLLBACK'); }
    }
  } else { // claim : UPDATE ... RETURNING atomique (les écrivains sont sérialisés par le verrou de la base)
    for (let fails = 0; fails < 1000;) {
      try { const r = st.all(worker); if (!r.length) break; won.push(r[0].id); } catch (e) { err(e); fails++; }
    }
  }
  d.close();
  parentPort.postMessage({ won, errors });
});
