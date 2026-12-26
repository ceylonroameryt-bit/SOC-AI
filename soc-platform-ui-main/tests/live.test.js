import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLiveArticles, recentItems, sectionOf } from '../server/services/liveSnapshotService.js';
import { getUniqueSources } from '../server/services/feedHealthService.js';
import { applySharedSnapshot } from '../server/services/sharedSnapshotService.js';
import { getNews, setSharedNews } from '../server/services/newsService.js';
import { getArticles, getArticleStats, replaceMemoryStore } from '../server/db/db.js';
import { getHeatmapData } from '../server/services/mitreService.js';

const now = Date.now();
const at = hours => new Date(now - hours * 3600000).toISOString();
const raw = (n, hours, extra = {}) => ({ title: `Story ${n}`, link: `https://example.com/${n}`, source: 'Test', severity: 'Low', pubDate: hours === null ? null : at(hours), contentSnippet: 'x'.repeat(900), content: '<p>long</p>', ...extra });

test('live articles are newest first, trimmed, with stable ids and the KEV flag only from the catalog', () => {
    const input = [raw(1, 50), raw(2, null), raw(3, 1, { title: 'Bug cve-2026-12345 patched' }), raw(4, 2, { title: 'CVE-2026-99999 on the CISA KEV list, says blog' })];
    const out = buildLiveArticles(input, [{ id: 'CVE-2026-12345', date: '2026-12-01' }]);
    assert.deepEqual(out.map(a => a.link.at(-1)), ['3', '4', '1', '2']);
    assert.equal(out[0].isKEV, true);
    assert.equal(out[0].kevDateAdded, '2026-12-01');
    assert.equal(out[1].isKEV, undefined);
    assert.ok(out.every(a => a.contentSnippet.length <= 500 && !('content' in a)));
    assert.equal(out[0].id, buildLiveArticles(input)[0].id);
});

test('gang claims, advisories and tools are kept apart from the news', () => {
    assert.deepEqual(sectionOf({ title: '🏴‍☠️ Lockbit5 has just published a new victim : Acme: Paris', sourceCategory: 'Dark Web' }), { section: 'victims', victim: { group: 'Lockbit5', name: 'Acme: Paris' } });
    assert.deepEqual(sectionOf({ title: 'Bank confirms ransomware attack', sourceCategory: 'News' }), { section: 'news' });
    assert.equal(sectionOf({ title: 'RHSA-2026:1', sourceCategory: 'Vulnerabilities' }).section, 'advisories');
    assert.equal(buildLiveArticles([raw(1, 1, { sourceCategory: 'Tools' })])[0].section, 'research');
});

test('a bulk feed cannot crowd out others, and a future date is not shown as breaking news', () => {
    const bulk = Array.from({ length: 500 }, (_, i) => raw(`b${i}`, 1));
    const out = buildLiveArticles([...bulk, raw('old', 900, { source: 'Other' }), raw('future', 0, { source: 'Other', dateAnomaly: true })]);
    assert.equal(out.filter(a => a.source === 'Test').length, 200);
    assert.equal(out.at(-1).title, 'Story future');
    assert.equal(out.at(-1).pubDate, null);
});

test('news filters, reports and ATT&CK counts all read the shared collection, without double counting', async () => {
    const articles = buildLiveArticles([raw(1, 1, { severity: 'Critical', title: 'Ransomware hits bank' }), raw(2, 72), raw(3, 24 * 20, { severity: 'High' })]);
    const snapshot = { version: 1, publishedAt: at(0), articles, health: [], runs: [] };
    try {
        applySharedSnapshot(snapshot);
        const hits = () => getHeatmapData().reduce((n, t) => n + t.hitCount, 0);
        const first = hits();
        applySharedSnapshot(snapshot);
        assert.ok(first > 0);
        assert.equal(hits(), first);
        assert.equal(getNews({ timeRange: '24h' }).length, 1);
        assert.equal(getNews({ timeRange: '7d' }).length, 2);
        assert.equal(getNews({ severity: 'high' }).length, 1);
        assert.deepEqual(getNews({ limit: 1, offset: 1 }).map(a => a.link), ['https://example.com/2']);
        assert.equal((await getArticles({ timeRange: '24h' }))[0].title, 'Ransomware hits bank');
        assert.equal((await getArticleStats('all')).critical, 1);
    } finally { setSharedNews(null); replaceMemoryStore({ articles: [], runs: [] }); }
});

test('A quiet source keeps its latest articles even when busier ones fill the page', () => {
    const now = Date.UTC(2026, 11, 26);
    const at = days => new Date(now - days * 86400000).toISOString();
    const items = Array.from({ length: 10 }, (_, i) => ({ title: `Old post ${i}`, pubDate: at(300 + i) }));
    assert.deepEqual(recentItems([...items].reverse(), now).map(i => i.title), ['Old post 0', 'Old post 1', 'Old post 2']);
    assert.equal(recentItems(Array.from({ length: 900 }, () => ({ pubDate: at(1) })), now).length, 200);

    const busy = Array.from({ length: 4500 }, (_, i) => ({ title: `Busy ${i}`, link: `https://b${i % 30}.test/${i}`, source: `Busy ${i % 30}`, pubDate: at(1) }));
    const quiet = [{ title: 'Quiet one', link: 'https://q.test/1', source: 'Quiet', pubDate: at(300) }];
    const kept = buildLiveArticles([...busy, ...quiet]);
    assert.equal(kept.length, 4000);
    assert.equal(kept.at(-1).source, 'Quiet');
});

test('The source list holds no invented addresses and no duplicates', () => {
    const sources = getUniqueSources();
    assert.equal(sources.filter(s => /threatnet\.org/.test(s.url)).length, 0);
    assert.equal(new Set(sources.map(s => s.id)).size, sources.length);
    assert.ok(sources.every(s => s.url.startsWith('https://') || s.url.startsWith('http://')));
});
