// Test harness only (not counted in LOC): DRIFT=rename|omit|status409 makes the implementation disagree with the spec.
export const DRIFT = process.env.DRIFT ?? 'none';
export function drift<T extends { name: string; createdAt: string }>(w: T): any {
  if (DRIFT === 'rename') { const { name, ...r } = w; return { ...r, title: name }; }
  if (DRIFT === 'omit') { const { createdAt, ...r } = w; return r; }
  return w;
}
