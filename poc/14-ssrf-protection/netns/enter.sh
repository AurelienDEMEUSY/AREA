#!/usr/bin/env bash
# Lance "$@" dans un espace de noms user+net+mount jetable (sans root) :
# réseau = loopback seul (aucun paquet ne sort), adresses "internes" et "publiques" de test
# ajoutées sur lo, résolveur système (getaddrinfo) redirigé vers le DNS de test (127.0.0.1:53).
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd)
exec unshare --user --map-root-user --net --mount bash -c '
  set -e
  D=$0
  for f in resolv.conf hosts nsswitch.conf; do mount --bind "$D/$f" "/etc/$f"; done
  ip link set lo up
  for a in 10.0.0.5 172.16.0.5 192.168.1.5 100.64.0.5 169.254.169.254 93.184.215.14 93.184.215.15 93.184.215.16; do
    ip addr add "$a/32" dev lo
  done
  # 64:ff9b::7f00:1 simule une passerelle NAT64 qui traduirait vers 127.0.0.1.
  for a in 64:ff9b::7f00:1 2001:4860:4860::8888; do ip -6 addr add "$a/128" dev lo; done
  exec "$@"' "$D" "$@"
