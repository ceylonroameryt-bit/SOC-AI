import test from 'node:test';
import assert from 'node:assert/strict';
import { factsOf, groupStories, listFlaws, urgentStories } from '../server/services/storyFacts.js';
import { assessSeverity } from '../server/services/severityEngine.js';
import { generateQueryBundle } from '../server/services/siemQueryService.js';

const now = Date.parse('2026-12-26T12:00:00Z');
const story = (title, extra = {}) => ({ title, link: title, source: 'Test', section: 'news', severity: 'Low', pubDate: '2026-12-26T08:00:00Z', contentSnippet: '', ...extra });
const facts = (title, extra) => factsOf(story(title, extra));

test('attacks are only reported when the article says they happened', () => {
    for (const t of ['PaperCut Warns of Active Exploitation of Multiple Unpatched Flaws', 'Attackers Exploit Coinbase Software Flaw to Steal $85 million', 'Critical Cisco Vulnerability Under Attack', 'Apple patches iPhone flaws, including one suspected in targeted attacks'])
        assert.equal(facts(t).exploited, true, t);
    for (const t of ['Flaw in router could be exploited by attackers', 'Vulnerability patched, no evidence it was exploited', 'New bug lets attackers exploit old phones', 'Health care is under attack', 'Attackers could exploit this flaw'])
        assert.equal(facts(t).exploited, false, t);
    assert.equal(facts('Quiet advisory', { isKEV: true }).exploited, true);
});

test('fix and score come from the wording, and stay empty when the article does not say', () => {
    assert.equal(facts('Adminer 6.3.4 patches a critical flaw').fix, 'available');
    assert.equal(facts('PaperCut zero-day vulnerabilities', { contentSnippet: 'Fixes are scheduled for December 28' }).fix, 'pending');
    assert.equal(facts('Three unpatched flaws in servers').fix, 'pending');
    assert.equal(facts('Vulnerability found in printer').fix, null);
    for (const [t, n] of [['bug (CVSS v3 score: 9.1)', 9.1], ['CVSSv3.1 9.8, CWE-94', 9.8], ['CVSS 10.0 heap overflow', 10], ['a CVSS v3.1 base score of 10.0.', 10], ['9.8 under CVSS 3.1 and', null], ['no score here', null]])
        assert.equal(facts(t).score, n, t);
});

test('reports of one event are grouped, separate events are not', () => {
    const list = ['PaperCut warns of AI-driven attacks on print management servers', 'PaperCut Warns of Exploit Chains Targeting Print Servers', 'City of Omaha confirms ransomware attack', 'Nexi confirms card data was stolen', 'Bank app outage this Christmas', 'Phone safety tips for Christmas']
        .map((t, i) => ({ ...story(t, { source: `S${i}` }), ...facts(t) }));
    assert.deepEqual(groupStories(list).map(g => g.sources.length), [2, 1, 1, 1, 1]);
});

test('urgent stories: exploited or serious, this week, no gang claims', () => {
    const out = urgentStories([
        story('Minor product news'),
        story('Hackers exploit Acme flaw', { severity: 'High' }),
        story('Old critical flaw exploited', { pubDate: '2026-12-01T00:00:00Z', severity: 'Critical' }),
        story('Gang claim', { severity: 'Critical', victim: { name: 'x', group: 'y' } }),
        story('Omaha confirms ransomware', { severity: 'High' })
    ], { now });
    assert.deepEqual(out.map(s => s.title), ['Hackers exploit Acme flaw', 'Omaha confirms ransomware']);
});

test('flaw list puts attacked flaws first and adds uncovered CISA entries once', () => {
    const kev = ['CVE-2026-11111', 'CVE-2026-22222'].map(id => ({ id, title: `KEV ${id}`, date: '2026-12-20', link: 'l' }));
    const out = listFlaws([story('CVE-2026-33333 fixed'), story('CVE-2026-11111 exploited', { isKEV: true })], kev, now);
    assert.deepEqual(out.map(r => r.cves[0]), ['CVE-2026-11111', 'CVE-2026-22222', 'CVE-2026-33333']);
});

test('severity follows stated facts and ignores "rce" inside other words', () => {
    assert.equal(assessSeverity(story('Open source tool gets new resource page')).severity, 'low');
    assert.equal(assessSeverity(story('Attackers Exploit Coinbase Software Flaw')).severity, 'high');
    assert.equal(assessSeverity(story('Critical ServiceNow flaw exploited')).severity, 'critical');
    assert.equal(assessSeverity(story('Nexi Confirms Data Breach')).severity, 'medium');
});

test('Elastic search uses the hash field that matches its length', () => {
    assert.match(generateQueryBundle('5e884898da28047151d0e56f8dc62927').queries.elastic, /file\.hash\.md5/);
    assert.equal(generateQueryBundle('8.8.8.8').queries.elastic, 'source.ip: "8.8.8.8" or destination.ip: "8.8.8.8"');
});
