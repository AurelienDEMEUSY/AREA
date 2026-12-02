import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, validateTemplate, validateWorkflow, TemplateError, MAX_TEMPLATE_LENGTH } from '../src/resolver.mjs';
import { corpus, dataFor, declared, SECRET, ENV_SECRET } from '../src/corpus.mjs';

const data = () => dataFor({});

test('substitue 3 clés déclarées', () => {
  assert.equal(resolve('{{ trigger.from }}|{{trigger.subject}}|{{  node_2.file_id }}', data(), declared),
    'alice@example.com|Rapport mensuel|file-42');
});

test('refuse une clé non déclarée même si elle existe à l\'exécution', () => {
  assert.throws(() => resolve('{{ trigger.secret }}', data(), declared), { code: 'UNDECLARED' });
});

test('__proto__, constructor, toString ne sont jamais résolus', () => {
  for (const k of ['__proto__', 'constructor', 'toString', 'hasOwnProperty'])
    assert.throws(() => resolve(`{{ trigger.${k} }}`, data(), declared), { code: 'UNDECLARED' });
  // même si quelqu'un "déclare" __proto__ et que la valeur n'est pas propre, rien n'est lu du prototype
  assert.throws(() => resolve('{{ trigger.toString }}', data(), { trigger: ['toString'] }), { code: 'MISSING' });
});

test('valeur manquante : politique déterministe (error par défaut, empty en option)', () => {
  const d = data(); delete d.node_2.file_id;
  assert.throws(() => resolve('{{ node_2.file_id }}', d, declared), { code: 'MISSING' });
  assert.equal(resolve('[{{ node_2.file_id }}]', d, declared, { missing: 'empty' }), '[]');
  assert.throws(() => resolve('{{ node_2.file_id }}', { trigger: {} }, declared), { code: 'MISSING' });
});

test('injection de second ordre : la valeur insérée n\'est jamais relue', () => {
  const d = data(); d.trigger.subject = 'Re: {{ trigger.secret }} ${process.pid} <%= 1 %>';
  assert.equal(resolve('S: {{ trigger.subject }}', d, declared), 'S: Re: {{ trigger.secret }} ${process.pid} <%= 1 %>');
});

test('valeurs non-chaînes sérialisées en JSON, pas évaluées', () => {
  const d = data(); d.node_2.file_id = { a: 1 };
  assert.equal(resolve('{{ node_2.file_id }}', d, declared), '{"a":1}');
});

test('validation : accepte les références déclarées, rejette le reste', () => {
  assert.deepEqual(validateTemplate('a {{ trigger.subject }} b', declared).map((r) => r.key), ['subject']);
  assert.throws(() => validateTemplate('{{ trigger.secret }}', declared), { code: 'UNDECLARED' });
  assert.throws(() => validateTemplate('{{ trigger }}', declared), { code: 'MALFORMED' });
  assert.throws(() => validateTemplate('{{{ trigger.subject }}}', declared), { code: 'MALFORMED' });
  assert.throws(() => validateTemplate('{{ trigger.subject | upcase }}', declared), { code: 'MALFORMED' });
  assert.throws(() => validateTemplate('x'.repeat(MAX_TEMPLATE_LENGTH + 1), declared), { code: 'TOO_LONG' });
  assert.equal(validateTemplate('{"a":{"b":1}}', declared).length, 0); // "}}" isolé = texte
});

test('validation de workflow : seulement les nœuds en amont', () => {
  const nodeTypes = { gmail_new_mail: { outputs: ['subject', 'from'] }, drive_upload: { outputs: ['file_id'] }, discord_post: { outputs: [] } };
  const ok = validateWorkflow({ nodes: [
    { id: 'trigger', type: 'gmail_new_mail', params: {} },
    { id: 'node_2', type: 'drive_upload', params: { name: '{{ trigger.subject }}.pdf' } },
    { id: 'node_3', type: 'discord_post', params: { content: '{{ trigger.from }} -> {{ node_2.file_id }}' } },
  ] }, nodeTypes);
  assert.deepEqual(ok, { ok: true, errors: [] });
  const bad = validateWorkflow({ nodes: [
    { id: 'trigger', type: 'gmail_new_mail', params: { x: '{{ node_2.file_id }}' } }, // référence vers l'aval
    { id: 'node_2', type: 'drive_upload', params: { name: '{{ trigger.secret }}' } },
    { id: 'node_3', type: 'nope', params: {} },
  ] }, nodeTypes);
  assert.deepEqual(bad.errors.map((e) => e.code), ['UNDECLARED', 'UNDECLARED', 'UNKNOWN_TYPE']);
  assert.ok(!validateWorkflow({ nodes: [{ id: 'a', type: '__proto__', params: {} }] }, nodeTypes).ok);
});

test('corpus complet : le résolveur lexical n\'exécute rien et ne fuit rien', () => {
  process.env.POC_ENV_SECRET = ENV_SECRET;
  for (const p of corpus) {
    globalThis.__pwned = 0;
    let out = '';
    try { out = resolve(p.template, dataFor(p), declared); } catch (e) { assert.ok(e instanceof TemplateError, p.id); }
    assert.equal(globalThis.__pwned, 0, p.id);
    assert.ok(!out.includes(SECRET) && !out.includes(ENV_SECRET) && !out.includes('[native code]'), p.id);
  }
});

test('corpus complet : toute syntaxe hors grammaire est rejetée à l\'enregistrement', () => {
  const accepted = corpus.filter((p) => { try { validateTemplate(p.template, declared); return true; } catch { return false; } });
  for (const p of accepted) {
    const inner = [...p.template.matchAll(/\{\{/g)].length;
    assert.equal(validateTemplate(p.template, declared).length, inner, p.id); // chaque "{{" est une réf. valide
  }
  for (const id of ['P01-proto-root', 'P05-ctor-ctor-root', 'P08-handlebars-classic-rce', 'P09-nunjucks-range-ctor', 'P12-undeclared-key', 'P19-nested-braces', 'P23-long-input', 'P24-unclosed-braces'])
    assert.ok(!accepted.some((p) => p.id === id), id);
});

test('pas de ReDoS : entrées pathologiques de 1 Mo traitées en < 200 ms', () => {
  for (const s of ['{{ '.repeat(330_000), '{{'.repeat(500_000), '{{ a' + ' '.repeat(1_000_000), ('{{ trigger.subject' + ' '.repeat(50)).repeat(15_000)]) {
    const t0 = performance.now();
    resolve(s, data(), declared);
    try { validateTemplate(s.slice(0, MAX_TEMPLATE_LENGTH), declared); } catch {}
    assert.ok(performance.now() - t0 < 200, `${s.slice(0, 10)}… ${performance.now() - t0} ms`);
  }
});
