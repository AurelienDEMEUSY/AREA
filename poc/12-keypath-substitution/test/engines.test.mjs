// Preuves de régression sur les moteurs tiers : si une version future corrige/casse, le test le signale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engines } from '../src/engines.mjs';
import { corpus, dataFor, declared } from '../src/corpus.mjs';

const run = async (engine, id) => {
  const p = corpus.find((x) => x.id === id);
  globalThis.__pwned = 0;
  let out = null;
  try { out = await engines[engine].compile(p.template, declared)(dataFor(p)); } catch { /* rejet */ }
  const pwned = globalThis.__pwned === 1;
  globalThis.__pwned = 0;
  return { out, pwned };
};

test('nunjucks 3.2.4 : range.constructor exécute du code (RCE)', async () => {
  assert.equal((await run('nunjucks', 'P09-nunjucks-range-ctor')).pwned, true);
});
test('lodash.template, eta, new Function : {{ }} = expression JS exécutée', async () => {
  for (const e of ['lodash.template', 'eta', 'new Function']) assert.equal((await run(e, 'P07-js-expression')).pwned, true, e);
});
test('handlebars 4.7.10 : charge RCE classique bloquée', async () => {
  assert.equal((await run('handlebars', 'P08-handlebars-classic-rce')).pwned, false);
});
test('tous les moteurs génériques rendent une clé non déclarée présente à l\'exécution', async () => {
  for (const e of Object.keys(engines).filter((x) => x !== 'lexical'))
    assert.match((await run(e, 'P12-undeclared-key')).out ?? '', /TOKEN-LEAK/, e);
});
