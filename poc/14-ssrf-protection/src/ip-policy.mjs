import ipaddr from 'ipaddr.js';

// IANA n'alloue que 2000::/3 en unicast global IPv6 ; tout le reste (::/96, 64:ff9b::/96 NAT64, fc00::/7…) est refusé.
const GLOBAL_V6 = ipaddr.parseCIDR('2000::/3');

/** true seulement pour une adresse IP publique routable (liste d'autorisation, pas liste de refus). */
export function isPublicAddress(ip) {
  if (typeof ip !== 'string' || !ipaddr.isValid(ip)) return false;
  const addr = ipaddr.process(ip); // ::ffff:a.b.c.d -> a.b.c.d
  if (addr.range() !== 'unicast') return false; // private, loopback, linkLocal, carrierGradeNat, reserved, rfc6052, 6to4, teredo…
  return addr.kind() === 'ipv4' || addr.match(GLOBAL_V6);
}
