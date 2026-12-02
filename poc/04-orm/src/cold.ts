// Démarrage à froid d'un ORM dans un process Node neuf : import, init, première requête (SELECT par PK).
// performance.now() part du démarrage du process.
const orm = process.argv[2];
// Pré-chargés hors chrono : communs à tous les cas (pg-boss n'est importé que par certains modules d'ORM).
await import('pg-boss'); await import('./common.ts');
const t0 = performance.now();
const mod = await import(`./orms/${orm}.ts`);
const t1 = performance.now();
const c = await mod.create(process.env.DATABASE_URL ?? 'postgresql://postgres:poc@127.0.0.1:42010/poc');
await c.selectById(1);
const t2 = performance.now();
await c.close();
console.log(JSON.stringify({ processStartToImportMs: Math.round(t0), importMs: Math.round(t1 - t0), initAndFirstQueryMs: Math.round(t2 - t1), processStartToFirstQueryMs: Math.round(t2) }));
process.exit(0);
