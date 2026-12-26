import test from 'node:test';
import assert from 'node:assert/strict';
import { listAiThreats, matchTechniques, TECHNIQUES } from '../server/services/aiThreatsService.js';

const ids = (title, snippet) => matchTechniques(title, snippet).map(t => t.id);

test('AI reports map to ATLAS techniques and show the words that matched', () => {
    assert.deepEqual(matchTechniques('Prompt injection found in AI mail assistant', ''), [{ id: 'AML.T0051', matched: 'Prompt injection' }]);
    assert.deepEqual(ids('Thousands of Fake AI Agent Skills Push Windows Infostealer', ''), ['AML.T0011.002']);
    assert.ok(ids('AI-assisted campaign targets defence firms', null).includes('AML.T0016.002'));
});

test('ordinary news and passing mentions are not tagged', () => {
    assert.deepEqual(ids('Gemini gets a new voice', ''), []);
    assert.deepEqual(ids('Supply chain attack hits airline', ''), []);
    assert.deepEqual(ids('AI news roundup', 'x'.repeat(400) + ' prompt injection'), []);
});

test('the list is newest first and leaves out gang claims and undated reports', () => {
    const a = (id, pubDate, extra) => ({ id, pubDate, title: 'Prompt injection in AI tool', link: 'https://example.com/' + id, source: 'S', severity: 'High', section: 'news', ...extra });
    const { reports, techniques } = listAiThreats([a('old', '2026-01-01T00:00:00Z'), a('new', '2026-02-01T00:00:00Z'), a('claim', '2026-02-02T00:00:00Z', { section: 'victims' }), a('undated', null)]);
    assert.deepEqual(reports.map(r => r.id), ['new', 'old']);
    assert.deepEqual(Object.keys(techniques), Object.keys(TECHNIQUES));
});

test('every technique has evidence to collect and rules to review', () => {
    for (const [id, t] of Object.entries(TECHNIQUES)) assert.ok(t.name && t.evidence.length && t.governance.every(g => g.ref && g.why), id);
});
