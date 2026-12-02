// Prints {"deps": <installed packages>, "install_kb": <size of node_modules>} for ./node_modules (Node or Bun).
import { readdirSync, lstatSync, existsSync } from 'node:fs';
import { join } from 'node:path';

let deps = 0;
function size(p) {
  const st = lstatSync(p);
  if (!st.isDirectory()) return st.size;
  let s = 0;
  for (const e of readdirSync(p)) s += size(join(p, e));
  return s;
}
function walk(nm) {
  if (!existsSync(nm)) return;
  for (const e of readdirSync(nm)) {
    if (e.startsWith('.')) continue;
    const p = join(nm, e);
    if (e.startsWith('@')) { for (const s of readdirSync(p)) visit(join(p, s)); } else visit(p);
  }
}
function visit(pkg) {
  if (!lstatSync(pkg).isDirectory() || !existsSync(join(pkg, 'package.json'))) return;
  deps++;
  walk(join(pkg, 'node_modules'));
}
walk('node_modules');
console.log(JSON.stringify({ deps, install_kb: Math.round(size('node_modules') / 1024) }));
