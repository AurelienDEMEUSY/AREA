// Usage: node e2e.mjs <name> <url> <outdir>
// Keyboard-only flow (Tab/Enter/Arrow/typing only) + axe-core WCAG 2.2 AA scans.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const [name, url, outdir] = process.argv.slice(2);
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url);
await page.waitForSelector('h1');

const violations = new Map();
async function scan(label) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  for (const v of r.violations) for (const n of v.nodes) {
    violations.set(v.id + ' ' + n.target.join(','), { rule: v.id, impact: v.impact, target: n.target.join(','), state: label, help: v.help });
  }
}

// Accessible-name approximation of the focused element (aria-labelledby > aria-label > label > text)
const focusedName = () => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return '';
  const txt = (e) => (e?.textContent ?? '').trim();
  const lb = el.getAttribute('aria-labelledby');
  if (lb) return lb.split(/\s+/).map((id) => txt(document.getElementById(id))).join(' ');
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
  if (el.labels?.length) return txt(el.labels[0]);
  return txt(el);
});
async function tabTo(re, label) {
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press('Tab');
    if (re.test(await focusedName())) return;
  }
  throw new Error(`focus never reached ${label} (${re})`);
}
const count = (sel) => page.locator(sel).count();

const steps = [];
async function step(label, fn) {
  try { await fn(); steps.push({ step: label, ok: true }); }
  catch (e) {
    const focused = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200));
    steps.push({ step: label, ok: false, error: String(e.message ?? e).split('\n')[0], focused });
    throw e;
  }
}

let pass = false;
try {
  await scan('initial');
  await step('save empty name shows error', async () => {
    await tabTo(/^(Save|Enregistrer)$/, 'Save');
    await page.keyboard.press('Enter');
    await page.getByText(/Name is required/).waitFor({ timeout: 2000 });
    if ((await page.locator('#wf-name').getAttribute('aria-invalid')) !== 'true') throw new Error('aria-invalid not set');
    await scan('error');
  });
  await step('type name', async () => {
    await tabTo(/^(Workflow name|Nom du workflow)$/, 'name input');
    await page.keyboard.type('Invoices');
  });
  await step('add 4 reactions', async () => {
    const before = await count('[data-testid=chain] [data-testid=reaction]');
    await tabTo(/^(Add reaction|Ajouter une réaction)$/, 'Add reaction');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Enter');
    // rendering may be async (e.g. zoneless Angular schedules change detection): poll up to 2 s
    let after = 0;
    for (let i = 0; i < 20 && after !== before + 4; i++) { await page.waitForTimeout(100); after = await count('[data-testid=chain] [data-testid=reaction]'); }
    if (after !== before + 4) throw new Error(`expected ${before + 4} reactions, got ${after}`);
  });
  await step('add condition', async () => {
    await tabTo(/^(Add condition|Ajouter une condition)$/, 'Add condition');
    await page.keyboard.press('Enter');
    await page.getByRole('group', { name: 'If true' }).waitFor({ timeout: 2000 });
    await page.getByRole('group', { name: 'If false' }).waitFor({ timeout: 2000 });
    await scan('condition');
  });
  await step('map {{ trigger.subject }} on reaction 1', async () => {
    await tabTo(/(Message content|Contenu du message)/, 'mapping select');
    const isNative = await page.evaluate(() => document.activeElement.tagName === 'SELECT');
    const activeOption = () => page.evaluate(() => {
      const a = document.activeElement;
      const id = a?.getAttribute('aria-activedescendant');
      const o = id ? document.getElementById(id) : a;
      return o?.getAttribute('role') === 'option' ? o.textContent : (a.tagName === 'SELECT' ? a.value : '');
    });
    if (!isNative) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
    let ok = false;
    for (let i = 0; i < 8 && !ok; i++) {
      if ((await activeOption()).includes('trigger.subject')) ok = true;
      else { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100); }
    }
    if (!ok) throw new Error('option trigger.subject never focused');
    if (!isNative) await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await scan('mapped');
    const preview = await page.locator('[data-testid=chain] [data-testid=reaction]').first().locator('[data-testid=mapping-preview]').textContent({ timeout: 2000 });
    if (preview.trim() !== '{{ trigger.subject }}') throw new Error(`preview is "${preview}"`);
  });
  await step('switch language to FR', async () => {
    await tabTo(/^(Français)$/, 'language toggle');
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { level: 1, name: 'Éditeur de workflow' }).waitFor({ timeout: 2000 });
    await page.waitForFunction(() => document.documentElement.lang === 'fr', null, { timeout: 2000 }).catch(() => {});
    const lang = await page.evaluate(() => document.documentElement.lang);
    if (lang !== 'fr') throw new Error(`html lang is "${lang}"`);
    await scan('fr');
  });
  pass = true;
} catch (e) { if (!steps.some((s) => !s.ok)) steps.push({ step: "harness", ok: false, error: String(e.message ?? e).split("\n")[0] }); }

await mkdir(outdir, { recursive: true });
await page.screenshot({ path: `${outdir}/${name}.png`, fullPage: true });
const v = [...violations.values()];
const byImpact = v.reduce((a, x) => ((a[x.impact] = (a[x.impact] ?? 0) + 1), a), {});
const result = { name, keyboardFlowPass: pass, steps, axe: { nodes: v.length, rules: [...new Set(v.map((x) => x.rule))], byImpact, details: v }, pageErrors: errors };
await writeFile(`${outdir}/${name}.e2e.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ name, pass, axeNodes: v.length, rules: result.axe.rules, failed: steps.find((s) => !s.ok) }));
await browser.close();
