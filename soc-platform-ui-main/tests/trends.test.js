import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrends } from '../server/services/trendsService.js';

const now = Date.parse('2026-12-01T00:00:00Z');
const a = (pubDate, severity = 'High') => ({ title: 't', link: pubDate, source: 's', category: 'c', severity, pubDate });

test('trend windows end at the newest article and ignore future or undated records', () => {
    const items = [a('2026-10-04T10:00:00Z', 'Critical'), a('2026-10-02T10:00:00Z', 'Informational'), a('2026-08-01T10:00:00Z'), a('2027-01-01T00:00:00Z'), a('')];
    const week = buildTrends(items, '7d', now);
    assert.equal(week.total, 2);
    assert.equal(week.asOf, '2026-10-04T10:00:00.000Z');
    assert.deepEqual(week.days.map(d => d.critical + d.low), [1, 0, 1]);
    assert.equal(buildTrends(items, 'all', now).total, 3);
    assert.deepEqual(buildTrends([], 'all', now).days, []);
});

test('ransomware claims are listed apart from the latest critical and high news', () => {
    const claim = { ...a('2026-10-04T12:00:00Z'), victim: { group: 'G', name: 'Acme' } };
    const out = buildTrends([claim, a('2026-10-03T10:00:00Z')], 'all', now);
    assert.deepEqual(out.priority.map(p => p.link), ['2026-10-03T10:00:00Z']);
    assert.deepEqual(out.victims.map(v => v.victim.name), ['Acme']);
});
