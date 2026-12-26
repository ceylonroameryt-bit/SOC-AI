import test from 'node:test';
import assert from 'node:assert/strict';
import { plainText, shortSummary } from '../src/utils/summary.js';
import { relatedReports } from '../server/services/storyFacts.js';
import { parseFeedXml } from '../server/services/ingestion/feedParser.js';

test('A feed summary loses its HTML, encoded characters and publisher boilerplate', () => {
    assert.equal(plainText('<p>Fake &#8220;gift card&#8221; checkers &amp; bots.</p>\n<p>The post <a href="x">Fake</a> appeared first on SC Media.</p>'), 'Fake “gift card” checkers & bots.');
    assert.equal(plainText('&lt;p&gt;Escaped markup&lt;/p&gt;'), 'Escaped markup');
    assert.equal(plainText('Versions < 2.1 are affected'), 'Versions < 2.1 are affected');
    assert.equal(plainText('A tag cut short <a href="https://exam'), 'A tag cut short');
    assert.equal(plainText('Bad code &#99999999; stays'), 'Bad code &#99999999; stays');
});

test('The short summary keeps whole sentences and is empty when the feed only repeats the title', () => {
    const long = 'First sentence here. '.repeat(30);
    const s = shortSummary('Title', long);
    assert.ok(s.length <= 320 && s.endsWith('here.'));
    assert.ok(shortSummary('Title', 'word '.repeat(200)).endsWith('…'));
    assert.equal(shortSummary('Same &amp; title', '<p>Same & title</p>'), '');
    assert.equal(shortSummary('Title', undefined), '');
});

test('Reports of one event share a story and only the older ones are repeats', () => {
    const at = h => new Date(Date.UTC(2026, 11, 20, h)).toISOString();
    const a = { title: 'Coinbase confirms insider breach of customer records', link: 'a', pubDate: at(9), source: 'A' };
    const b = { title: 'Insider breach at Coinbase exposes customer records', link: 'b', pubDate: at(5), source: 'B' };
    const c = { title: 'Weather satellites get a new antenna', link: 'c', pubDate: at(4), source: 'C' };
    const related = relatedReports([a, b, c]);
    assert.deepEqual(related.get('a'), { story: 'a' });
    assert.deepEqual(related.get('b'), { story: 'a', isRepeat: true });
    assert.equal(related.has('c'), false);
});

test('Flaws from a site\'s "Related Posts" list are not credited to the article', async () => {
    const xml = `<rss version="2.0"><channel><title>T</title><item><title>Emacs flaw</title><link>https://e.test/1</link><description><![CDATA[<p>About CVE-2026-1111.</p>\n<p>Related Posts:</p>\n<ul><li>Proxmox CVE-2026-2222</li></ul>]]></description></item></channel></rss>`;
    const { items } = await parseFeedXml(xml);
    assert.equal(items[0].contentSnippet, 'About CVE-2026-1111.');
});
