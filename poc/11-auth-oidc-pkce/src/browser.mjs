// Navigateur minimal : suit les redirections de l'IdP avec un pot à cookies, remplit le formulaire
// de login Keycloak, et s'arrête dès qu'une redirection quitte l'origine de l'IdP (= callback du client).
import { USER } from './config.mjs';

export class Jar {
  constructor() { this.byHost = new Map(); }
  store(url, res) {
    const host = new URL(url).host;
    const jar = this.byHost.get(host) ?? new Map();
    for (const sc of res.headers.getSetCookie()) {
      const nv = sc.split(';')[0];
      const i = nv.indexOf('=');
      const name = nv.slice(0, i).trim(), value = nv.slice(i + 1);
      if (value === '' || /max-age=0|expires=thu, 01 jan 1970/i.test(sc)) jar.delete(name); else jar.set(name, value);
    }
    this.byHost.set(host, jar);
  }
  header(url) { return [...(this.byHost.get(new URL(url).host) ?? [])].map(([n, v]) => `${n}=${v}`).join('; '); }
  get(url, name) { return this.byHost.get(new URL(url).host)?.get(name); }
  set(url, name, value) {
    const host = new URL(url).host;
    if (!this.byHost.has(host)) this.byHost.set(host, new Map());
    if (value === undefined) this.byHost.get(host).delete(name); else this.byHost.get(host).set(name, value);
  }
  names(url) { return [...(this.byHost.get(new URL(url).host)?.keys() ?? [])]; }
}

export async function request(jar, url, init = {}) {
  const go = () => fetch(url, { ...init, redirect: 'manual', headers: { ...(init.headers ?? {}), cookie: jar.header(url) } });
  // ponytail: une seule relance si une connexion keep-alive vers un serveur de test redémarré sur le même port est périmée
  const res = await go().catch((e) => (e.cause?.code === 'UND_ERR_SOCKET' ? go() : Promise.reject(e)));
  jar.store(url, res);
  return res;
}

/** Suit le flux sur l'IdP. Retourne { redirectedTo } si l'IdP redirige hors de son origine, sinon { error }. */
export async function driveIdp(authUrl, jar = new Jar()) {
  const idpOrigin = new URL(authUrl).origin;
  let url = authUrl, init = {};
  for (let hop = 0; hop < 15; hop++) {
    const res = await request(jar, url, init);
    init = {};
    if (res.status >= 300 && res.status < 400) {
      const next = new URL(res.headers.get('location'), url);
      if (next.origin !== idpOrigin || !/^https?:$/.test(next.protocol)) return { redirectedTo: next.href, jar };
      url = next.href;
      continue;
    }
    const body = await res.text();
    const form = /<form[^>]+id="kc-form-login"[^>]+action="([^"]+)"/.exec(body);
    if (res.status === 200 && form) {
      url = form[1].replaceAll('&amp;', '&');
      init = { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ username: USER.username, password: USER.password, credentialId: '' }).toString() };
      continue;
    }
    return { error: { status: res.status, body: body.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200) }, jar };
  }
  return { error: { status: 0, body: 'too many hops' }, jar };
}
