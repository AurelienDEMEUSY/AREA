// Copies template/ to <dest> and duplicates the real PoC sources into ~200 TS/TSX files.
// Usage: node scripts/gen.mjs <dest>
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const dest = process.argv[2];
if (!dest) throw new Error('usage: gen.mjs <dest>');
const tpl = new URL('../template/', import.meta.url).pathname;
rmSync(dest, { recursive: true, force: true });
cpSync(tpl, dest, { recursive: true });
const p = (...s) => join(dest, ...s);
const pad = (i) => String(i).padStart(2, '0');
const write = (f, s) => { mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, s); };

// Web: 60 copies of the React builder (08-web-frameworks).
const app = readFileSync(p('apps/web/src/App.tsx'), 'utf8').replace("from './lib/keys'", "from '../lib/keys'");
const feats = [];
for (let i = 1; i <= 60; i++) {
  write(p(`apps/web/src/features/Feature${pad(i)}.tsx`), app.replace('export default function App()', `export default function Feature${pad(i)}()`));
  feats.push(`export { default as Feature${pad(i)} } from './Feature${pad(i)}';`);
}
write(p('apps/web/src/features/index.ts'), feats.join('\n') + '\n');

// Server: 40 Nest modules (controller + schemas) from 06-openapi-contract/nest-zod.
const ctrl = readFileSync(p('apps/server/src/app.controller.ts'), 'utf8');
const sch = readFileSync(p('apps/server/src/schemas.ts'), 'utf8');
const ctrls = [];
for (let i = 1; i <= 40; i++) {
  const n = pad(i);
  write(p(`apps/server/src/modules/m${n}/controller.ts`), ctrl
    .replace("@Controller()", `@Controller('m${n}')`).replace('class AppController', `class M${n}Controller`));
  write(p(`apps/server/src/modules/m${n}/schemas.ts`), sch.replaceAll("id: '", `id: 'M${n}`));
  ctrls.push(`import { M${n}Controller } from './modules/m${n}/controller.js';`);
}
write(p('apps/server/src/controllers.ts'), ctrls.join('\n') + `\n\nexport const controllers = [${Array.from({ length: 40 }, (_, i) => `M${pad(i + 1)}Controller`).join(', ')}];\n`);

// Shared: 30 service descriptors (Zod schemas for action/reaction payloads).
const svcs = [];
for (let i = 1; i <= 30; i++) {
  const n = pad(i);
  write(p(`packages/shared/src/services/s${n}.ts`), `import { z } from 'zod';

export const Service${n}Action = z.object({
  service: z.literal('service${n}'),
  event: z.enum(['created', 'updated', 'deleted']),
  payload: z.record(z.string(), z.string()),
  receivedAt: z.iso.datetime(),
});
export const Service${n}Reaction = z.object({ target: z.string().min(1), template: z.string().max(2000) });
export type Service${n}Action = z.infer<typeof Service${n}Action>;

export function describeService${n}(a: Service${n}Action): string {
  return \`\${a.service}:\${a.event}:\${Object.keys(a.payload).length}\`;
}
`);
  svcs.push(`export * from './s${n}.js';`);
}
write(p('packages/shared/src/services/index.ts'), svcs.join('\n') + '\n');

// Mobile: 20 screens copied from the Expo app (10-mobile-apk-build).
const mob = readFileSync(p('apps/mobile/App.tsx'), 'utf8').replace("import './src/i18n';", "import '../i18n';");
for (let i = 1; i <= 20; i++) {
  write(p(`apps/mobile/src/screens/Screen${pad(i)}.tsx`), mob.replace('export default function App()', `export default function Screen${pad(i)}()`));
}
