import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOverview } from '../server/services/overviewService.js';

const now = Date.parse('2026-12-20T12:00:00Z');
const at = hours => new Date(now - hours * 3600000).toISOString();
const a = (n, hours, extra = {}) => ({ title: `Story ${n}`, link: `l${n}`, source: `S${n}`, severity: 'Low', section: 'news', pubDate: at(hours), contentSnippet: '', ...extra });

test('front page totals keep gang claims apart from articles', () => {
    const out = buildOverview([
        a(1, 2, { severity: 'High', intelCategory: 'malware' }), a(2, 30, { intelCategory: 'needs-classification' }), a(3, -5),
        a(4, 3, { section: 'victims', severity: 'High', victim: { group: 'G', name: 'Acme' } })
    ], [], now);
    assert.equal(out.articles24h, 1);
    assert.equal(out.articlesDayBefore, 1);
    assert.equal(out.serious24h, 1);
    assert.equal(out.claims24h, 1);
    assert.deepEqual(out.topics, [{ id: 'malware', count: 1, serious: 1 }, { id: 'general-security-news', count: 1, serious: 0 }]);
    assert.deepEqual(out.gangs, [{ name: 'G', count: 1 }]);
    assert.equal(out.days.reduce((n, d) => n + d.critical + d.high + d.medium + d.low, 0), 2);
});

test('flaws are counted once per site, and round-ups do not count', () => {
    const out = buildOverview([
        a(1, 2, { title: 'CVE-2026-1111 hits X' }), a(2, 3, { title: 'More on CVE-2026-1111', source: 'S1' }), a(3, 4, { title: 'CVE-2026-1111 explained' }),
        a(4, 5, { title: 'CVE-2026-1111 CVE-2026-1112 CVE-2026-1113 CVE-2026-1114' }), a(5, 5, { title: 'Only one site has CVE-2026-2222' })
    ], [], now);
    assert.deepEqual(out.reportedFlaws.map(f => [f.id, f.count]), [['CVE-2026-1111', 2]]);
});

test('CISA deadlines run from today, soonest first, and past ones are left out', () => {
    const k = (id, dueDate) => ({ id, title: id, vendor: 'V', product: id[0], date: '2026-12-01', dueDate, link: id });
    const out = buildOverview([], [k('A', '2026-12-25'), k('B', '2026-12-20'), k('B2', '2026-12-20'), k('C', '2026-12-19'), k('D', null), k('E', '2027-02-01')], now);
    assert.deepEqual(out.due.map(d => d.ids), [['B', 'B2'], ['A']]);
    assert.equal(out.dueToday, 2);
    assert.equal(out.claimsSince, null);
});
