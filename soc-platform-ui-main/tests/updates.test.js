import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBlocklist } from '../src/utils/blocklist.js';
import { dedupe, isBlockable, isFirewall, mergePatches, parseCompromisedIps, parseDrop, parseKev } from '../server/services/updatesService.js';

const kev = parseKev(JSON.stringify({ vulnerabilities: [
    { cveID: 'CVE-2026-1111', vendorProject: 'Microsoft', product: 'Windows', vulnerabilityName: 'A', dateAdded: '2026-01-02', requiredAction: 'Patch', dueDate: '2026-01-20', knownRansomwareCampaignUse: 'Known' },
    { cveID: 'CVE-2026-2222', vendorProject: 'Cisco', product: 'Adaptive Security Appliance', vulnerabilityName: 'B', dateAdded: '2026-01-03' }
] }));

test('firewall products are separated from other systems', () => {
    assert.deepEqual(kev.map(k => k.group), ['system', 'firewall']);
    assert.equal(isFirewall('Cisco', 'IOS XE'), false);
});

test('exploited advisories gain the CISA deadline without listing the same CVE twice', () => {
    const advisory = { id: 'CVE-2026-1111', cves: ['CVE-2026-1111'], date: '2026-01-01', exploited: false };
    const bundle = { id: 'USN-1', cves: ['CVE-2026-2222'], date: '2026-01-01', exploited: false };
    const merged = mergePatches(kev, [advisory, bundle]);
    assert.deepEqual(merged.map(m => m.id).sort(), ['CVE-2026-1111', 'CVE-2026-2222', 'USN-1']);
    const ms = merged.find(m => m.id === 'CVE-2026-1111');
    assert.equal(ms.exploited, true); assert.equal(ms.dueDate, '2026-01-20'); assert.equal(ms.ransomware, true);
});

test('IP lists skip comments and metadata lines', () => {
    assert.deepEqual(parseCompromisedIps('# note\n1.2.3.4\n\nbad\n').map(i => i.address), ['1.2.3.4']);
    assert.deepEqual(parseDrop('{"cidr":"1.10.16.0/20","sblid":"SBL1"}\n{"type":"metadata"}\n').map(i => i.address), ['1.10.16.0/20']);
});

test('only public, well-formed IPv4 addresses reach the copyable block list', () => {
    for (const bad of ['10.0.0.1', '192.168.0.0/16', '0.0.0.0/0', '127.0.0.1', '999.1.1.1', '1.2.3.4/33', '8.0.0.0/4', '1.2.3.4; reboot', '172.16.0.0/12', '224.0.0.1', '192.0.0.0/8', '172.0.0.0/8']) assert.equal(isBlockable(bad), false, bad);
    for (const good of ['1.2.3.4', '1.10.16.0/20']) assert.equal(isBlockable(good), true, good);
});

test('block list formats use the right masks and drop duplicates', () => {
    const ips = ['1.2.3.4', '1.10.16.0/20', '1.2.3.4'];
    assert.equal(buildBlocklist('plain', ips), '1.2.3.4\n1.10.16.0/20\n');
    assert.match(buildBlocklist('cisco', ips), /network-object host 1\.2\.3\.4\n network-object 1\.10\.16\.0 255\.255\.240\.0/);
    assert.match(buildBlocklist('fortigate', ips), /set subnet 1\.10\.16\.0 255\.255\.240\.0[\s\S]*set member "TL-1\.2\.3\.4" "TL-1\.10\.16\.0\/20"/);
    assert.match(buildBlocklist('windows', ips), /\$ips = '1\.2\.3\.4','1\.10\.16\.0\/20'/);
    assert.equal(buildBlocklist('linux', ips).match(/ipset add/g).length, 2);
});

test('repeated feed entries are listed once, keeping the first and the order', () => {
    assert.deepEqual(dedupe([{ id: 'a', n: 1 }, { id: 'b' }, { id: 'a', n: 2 }]), [{ id: 'a', n: 1 }, { id: 'b' }]);
    assert.equal(dedupe([{ address: '1.2.3.4', port: 80 }, { address: '1.2.3.4', port: 443 }, { address: '1.2.3.4', port: 80 }]).length, 2);
});
