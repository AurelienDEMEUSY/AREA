import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPublicAddress } from '../src/ip-policy.mjs';

test('refuse loopback, privé, réservé, mappé, NAT64', () => {
  for (const ip of ['127.0.0.1', '127.255.0.1', '0.0.0.0', '10.0.0.5', '172.16.0.5', '172.31.255.255', '192.168.1.5',
    '100.64.0.5', '169.254.169.254', '192.0.2.1', '198.18.0.1', '224.0.0.1', '255.255.255.255', '240.0.0.1',
    '::1', '::', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::7f00:1', 'fc00::1', 'fd12::1', 'fe80::1',
    '::127.0.0.1', '2002:7f00:1::', 'ff02::1', 'pas-une-ip', '', undefined]) {
    assert.equal(isPublicAddress(ip), false, String(ip));
  }
});

test('accepte des adresses publiques', () => {
  for (const ip of ['93.184.215.14', '8.8.8.8', '172.32.0.1', '2001:4860:4860::8888', '::ffff:8.8.8.8']) {
    assert.equal(isPublicAddress(ip), true, ip);
  }
});
