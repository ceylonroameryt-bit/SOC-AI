import test from 'node:test';
import assert from 'node:assert/strict';
import { findIndicators } from '../src/utils/indicators.js';
import { buildStix } from '../src/utils/blocklist.js';

test('indicators are found once each, refanged, without file names or bad IPs', () => {
    const out = findIndicators('Blocked 8.8.8.8 and 8.8.8.8, hxxps://Bad[.]example.com/a, invoice.pdf and cmd.exe, 999.1.1.1, version 1.2.3.4.5, file 5E884898da28047151d0e56f8dc62927, cve-2021-44228.');
    assert.deepEqual(out.map(i => [i.type, i.value]), [['ip', '8.8.8.8'], ['domain', 'bad.example.com'], ['hash', '5e884898da28047151d0e56f8dc62927'], ['cve', 'CVE-2021-44228']]);
    assert.deepEqual(findIndicators('nothing to see'), []);
});

test('STIX bundle has the fields STIX 2.1 requires and unique ids', () => {
    const b = buildStix([{ address: '1.2.3.4', threat: 'C2', source: 'Feodo' }, { address: '5.6.0.0/16', threat: 'x', source: 'y' }], '2026-12-26T00:00:00.000Z');
    assert.match(b.id, /^bundle--[0-9a-f-]{36}$/);
    assert.equal(new Set(b.objects.map(o => o.id)).size, 2);
    assert.equal(b.objects[1].pattern, "[ipv4-addr:value = '5.6.0.0/16']");
    for (const k of ['type', 'spec_version', 'id', 'created', 'modified', 'valid_from', 'pattern', 'pattern_type']) assert.ok(b.objects[0][k], k);
});
