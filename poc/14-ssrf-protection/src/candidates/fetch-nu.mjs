// (1) Référence sans protection : fetch natif de Node, redirections suivies, aucune limite.
export default async function call(url, { signal }) {
  const res = await fetch(url, { signal });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}
