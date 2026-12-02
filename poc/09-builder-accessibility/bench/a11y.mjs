// Usage: node a11y.mjs <builder> <url> <outdir>
// (a) axe WCAG 2.2 AA, (b) keyboard-only add + connect, (c) pointer: click-to-connect vs drag,
// (d) computed accessible names (Chrome AX tree), (e) live-region announcements.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const [name, url, outdir] = process.argv.slice(2);
await mkdir(outdir, { recursive: true });
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Per-library selectors. prev = node to connect from (end of "if true" branch), fresh = node created by "Add reaction".
const C = {
  reactflow: { p: 'react-flow', prev: 'r2', fresh: 'r4' },
  svelteflow: { p: 'svelte-flow', prev: 'r2', fresh: 'r4' },
  vueflow: { p: 'vue-flow', prev: 'r2', fresh: 'r4' },
  rete: { rete: true, prev: 'Reaction 2 (if true)', fresh: 'Reaction 4' },
  list: { list: true },
}[name];
const S = C.p ? {
  nodeAll: `.${C.p}__node`, handleAll: `.${C.p}__handle`, edgeAll: `.${C.p}__edge`,
  node: (id) => `.${C.p}__node[data-id="${id}"]`,
  src: (id) => `.${C.p}__handle.source[data-nodeid="${id}"]`,
  tgt: (id) => `.${C.p}__handle.target[data-nodeid="${id}"]`,
} : C.rete ? {
  nodeAll: '[data-testid="node"]', handleAll: '[data-testid$="-socket"]', edgeAll: '[data-testid="connection"]',
  node: (l) => `[data-testid="node"]:has([data-testid="title"]:text-is("${l}"))`,
  src: (l) => `[data-testid="node"]:has([data-testid="title"]:text-is("${l}")) [data-testid="output-socket"]`,
  tgt: (l) => `[data-testid="node"]:has([data-testid="title"]:text-is("${l}")) [data-testid="input-socket"]`,
} : {
  nodeAll: '[data-testid="reaction"], [data-testid="trigger"], [data-testid="condition"]', handleAll: 'none-', edgeAll: 'none-',
};

const browser = await chromium.launch();
async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  // (e) record every text change inside live regions
  await page.addInitScript(() => {
    window.__live = [];
    const sel = '[aria-live], [role=status], [role=alert], [role=log]';
    new MutationObserver((ms) => {
      for (const m of ms) {
        const el = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest(sel);
        if (el && el.getAttribute('aria-live') !== 'off') { const t = el.textContent.trim(); if (t && window.__live.at(-1) !== t) window.__live.push(t); }
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.goto(url);
  await page.waitForSelector('h1');
  await page.waitForTimeout(600);
  return page;
}
const count = (page, sel) => page.locator(sel).count();
const poll = async (fn, ms = 1500) => { for (let t = 0; t < ms; t += 100) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); } return fn(); };
const describe = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return 'body';
  return `${a.tagName.toLowerCase()}${a.getAttribute('role') ? '[role=' + a.getAttribute('role') + ']' : ''}${a.getAttribute('aria-label') ? '[aria-label="' + a.getAttribute('aria-label') + '"]' : ''} .${[...a.classList].slice(0, 3).join('.')} "${a.textContent.trim().slice(0, 40)}"`;
});
const focusMatches = (page, sel) => page.evaluate((s) => { try { return !!document.activeElement?.matches(s); } catch { return false; } }, sel);
async function tabTo(page, pred, max = 80) {
  for (let i = 0; i < max; i++) { await page.keyboard.press('Tab'); if (await pred()) return true; }
  return false;
}
const byText = (page, re) => () => page.evaluate((src) => new RegExp(src).test(document.activeElement?.textContent.trim() ?? ''), re.source);
async function axe(page, label, into) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  for (const v of r.incomplete) for (const n of v.nodes) incomplete.set(v.id + n.target.join(','), { rule: v.id, target: n.target.join(','), state: label });
  for (const v of r.violations) for (const n of v.nodes) into.set(v.id + n.target.join(','), { rule: v.id, impact: v.impact, target: n.target.join(','), state: label, help: v.help });
}
// (d) Chrome computed role/name through CDP
async function axInfo(page, sel) {
  const el = page.locator(sel).first();
  if (!(await el.count())) return { selector: sel, found: false };
  await page.evaluate(() => document.querySelectorAll('[data-ax-probe]').forEach((e) => e.removeAttribute('data-ax-probe')));
  await el.evaluate((e) => e.setAttribute('data-ax-probe', '1'));
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-ax-probe]' });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  const attrs = await el.evaluate((e) => ({ text: e.textContent.trim().slice(0, 60), tabindex: e.getAttribute('tabindex'), role: e.getAttribute('role'), ariaLabel: e.getAttribute('aria-label'),
    describedby: e.getAttribute('aria-describedby') ? document.getElementById(e.getAttribute('aria-describedby'))?.textContent : null }));
  return { selector: sel, found: true, axRole: nodes[0]?.role?.value, axName: nodes[0]?.name?.value ?? '', ...attrs };
}

const out = { name, axe: {}, keyboard: {}, pointer: {}, names: {}, live: {} };
const violations = new Map();
const incomplete = new Map(); // axe 'needs review' (e.g. contrast it cannot compute)
let page = await open();
await axe(page, 'initial', violations);
await page.screenshot({ path: `${outdir}/${name}-initial.png` });

// ---------- (b) keyboard only ----------
const kb = out.keyboard;
try {
  const nodes0 = await count(page, S.nodeAll);
  const addRe = C.list ? /^Add reaction \(if true\)$/ : /^Add reaction$/;
  kb.addButtonReached = await tabTo(page, byText(page, addRe));
  await page.keyboard.press('Enter');
  kb.addNode = await poll(async () => (await count(page, S.nodeAll)) > nodes0);
  if (C.list) {
    // list: adding to the branch *is* connecting (the new step is appended after the previous one)
    const branch = await page.getByRole('group', { name: 'If true' }).locator('[data-testid=reaction]').allTextContents();
    kb.connect = branch.length === 2;
    kb.connectHow = 'Implicit: "Add reaction (if true)" appends the step after the last step of the branch (Enter on a button).';
  }
  // survey of focus stops
  const stops = [];
  await page.locator('h1').click({ position: { x: 1, y: 1 } }).catch(() => {}); // reset focus to page start (setup only)
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const d = await describe(page);
    const kind = (await focusMatches(page, S.nodeAll)) ? 'node' : (await focusMatches(page, S.handleAll)) ? 'handle' : (await focusMatches(page, S.edgeAll)) ? 'edge' : 'other';
    if (stops.length && stops[0].d === d) break;
    stops.push({ kind, d });
  }
  kb.focusStops = stops;
  kb.focusableNodes = stops.filter((s) => s.kind === 'node').length;
  kb.focusableHandles = stops.filter((s) => s.kind === 'handle').length;
  kb.focusableEdges = stops.filter((s) => s.kind === 'edge').length;
  if (!C.list) {
    const e0 = await count(page, S.edgeAll);
    const attempts = [];
    // Attempt 1: Tab to the source handle of prev, Enter/Space, then Tab to target handle of the new node, Enter/Space
    for (const key of ['Enter', 'Space']) {
      await page.evaluate(() => document.activeElement?.blur());
      const okSrc = await tabTo(page, () => focusMatches(page, S.src(C.prev)));
      if (okSrc) await page.keyboard.press(key);
      const okTgt = okSrc && await tabTo(page, () => focusMatches(page, S.tgt(C.fresh)));
      if (okTgt) await page.keyboard.press(key);
      const ok = await poll(async () => (await count(page, S.edgeAll)) > e0, 800);
      attempts.push({ how: `Tab to source handle, ${key}, Tab to target handle, ${key}`, sourceHandleReachable: okSrc, targetHandleReachable: !!okTgt, edgeCreated: ok });
      if (ok) break;
    }
    // Attempt 2: focus the previous node, Enter (select) then arrows / Enter — documents what a focused node offers
    if (!attempts.some((a) => a.edgeCreated)) {
      await page.evaluate(() => document.activeElement?.blur());
      const okNode = await tabTo(page, () => focusMatches(page, S.node(C.prev)));
      let moved = null;
      if (okNode) {
        const before = await page.locator(S.node(C.prev)).evaluate((e) => e.getAttribute('style') + e.getAttribute('transform') + (e.closest('[transform]')?.getAttribute('transform') ?? ''));
        await page.keyboard.press('Enter');
        for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(300);
        const after = await page.locator(S.node(C.prev)).evaluate((e) => e.getAttribute('style') + e.getAttribute('transform') + (e.closest('[transform]')?.getAttribute('transform') ?? ''));
        moved = before !== after;
      }
      const ok = (await count(page, S.edgeAll)) > e0;
      attempts.push({ how: 'Tab to previous node, Enter, ArrowRight x3 (node selection / keyboard move)', nodeReachable: okNode, nodeMovedWithArrows: moved, edgeCreated: ok });
    }
    kb.connectAttempts = attempts;
    kb.connect = attempts.some((a) => a.edgeCreated);
  }
  await axe(page, 'after-keyboard', violations);
  await page.screenshot({ path: `${outdir}/${name}-keyboard.png` });
} catch (e) { kb.error = String(e.message).split('\n')[0]; }
out.live.afterKeyboard = await page.evaluate(() => window.__live);
out.live.regions = await page.evaluate(() => [...document.querySelectorAll('[aria-live], [role=status], [role=alert], [role=log]')].map((e) => ({ tag: e.tagName.toLowerCase(), id: e.id, ariaLive: e.getAttribute('aria-live'), role: e.getAttribute('role'), text: e.textContent.trim().slice(0, 200) })));
out.live.describedByTexts = await page.evaluate(() => [...new Set([...document.querySelectorAll('[aria-describedby]')].map((e) => e.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent.trim()).join(' | ')))]);

// ---------- (d) accessible names ----------
if (!C.list) {
  out.names.previousNode = await axInfo(page, S.node(C.prev));
  out.names.sourceHandle = await axInfo(page, S.src(C.prev));
  out.names.targetHandle = await axInfo(page, S.tgt(C.fresh));
  out.names.edge = await axInfo(page, S.edgeAll);
} else {
  out.names.step = await axInfo(page, '[data-testid=reaction] h3');
  out.names.mappingSelect = await axInfo(page, '[data-testid=reaction] button');
  out.names.removeButton = await axInfo(page, '[data-testid=reaction] button:has-text("Remove")');
  out.names.branch = await axInfo(page, '[role=group]');
}
await page.context().close();

// ---------- (c) pointer: single-pointer click-to-connect, then drag ----------
const pt = out.pointer;
if (C.list) {
  page = await open();
  await page.getByRole('button', { name: 'Add reaction (if true)' }).click();
  pt.clickAdd = (await page.getByRole('group', { name: 'If true' }).locator('[data-testid=reaction]').count()) === 2;
  pt.clickToConnect = pt.clickAdd;
  pt.dragRequired = false;
  pt.note = 'No canvas: every operation is a button/select click.';
  out.live.afterPointer = await page.evaluate(() => window.__live);
  await page.context().close();
} else {
  for (const mode of ['click', 'drag']) {
    page = await open();
    try {
      await page.getByRole('button', { name: 'Add reaction' }).click();
      await page.waitForTimeout(400);
      const e0 = await count(page, S.edgeAll);
      const src = page.locator(S.src(C.prev)).first(), tgt = page.locator(S.tgt(C.fresh)).first();
      if (mode === 'click') { await src.click({ force: true }); await page.waitForTimeout(200); await tgt.click({ force: true }); }
      else {
        const a = await src.boundingBox(), b = await tgt.boundingBox();
        await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
        for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + (b.x - a.x) * i / 10 + a.width / 2, a.y + (b.y - a.y) * i / 10 + a.height / 2);
        await page.mouse.up();
      }
      pt[mode === 'click' ? 'clickToConnect' : 'dragToConnect'] = await poll(async () => (await count(page, S.edgeAll)) > e0, 1000);
      if (mode === 'click') { await axe(page, 'after-click-connect', violations); out.live.afterPointer = await page.evaluate(() => window.__live); }
      await page.screenshot({ path: `${outdir}/${name}-${mode}-connect.png` });
    } catch (e) { pt[mode + 'Error'] = String(e.message).split('\n')[0]; }
    await page.context().close();
  }
  pt.clickAdd = true;
  pt.dragRequired = !pt.clickToConnect;
}

const v = [...violations.values()];
out.axe = { nodes: v.length, rules: [...new Set(v.map((x) => x.rule))], byImpact: v.reduce((a, x) => ((a[x.impact] = (a[x.impact] ?? 0) + 1), a), {}), details: v, incompleteNodes: incomplete.size, incompleteRules: [...new Set([...incomplete.values()].map((x) => x.rule))] };
await writeFile(`${outdir}/${name}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ name, axe: out.axe.rules, byImpact: out.axe.byImpact, kbAdd: kb.addNode, kbConnect: kb.connect, focus: { n: kb.focusableNodes, h: kb.focusableHandles, e: kb.focusableEdges }, click: pt.clickToConnect, drag: pt.dragToConnect, live: out.live.afterKeyboard }));
await browser.close();
