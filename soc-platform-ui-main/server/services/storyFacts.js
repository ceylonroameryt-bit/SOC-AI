/**
 * storyFacts.js
 * Facts stated in an article's own wording, plus the CISA flag set at collection. Nothing here is guessed:
 * when an article does not say, the value is null and the page shows "Not recorded".
 */
import { impactReader } from './impactFacts.js';
import { kindOf } from './flawKinds.js';

const DAY = 24 * 60 * 60 * 1000;

const FLAW = /\bCVE-\d{4}-\d|vulnerab|\bflaws?\b|zero[- ]?day|\b0-day|\bbugs?\b|\bRCE\b|sandbox escape|code execution|\bexploit chains?\b/i;
const ACTORS = '(?:hackers?|attackers?|threat actors?|criminals)';
// Removed before looking for exploitation: possibilities and denials are not reports of attacks.
const HYPOTHETICAL = new RegExp([
    String.raw`\b(?:can|could|may|might|would|to|if|when|must) be (?:\w+ )?exploited`,
    String.raw`\b(?:no|not|never|without)\b[^.]{0,40}exploit\w*`,
    String.raw`\b(?:let|allow|enabl|help|could|can|may|might)\w*\b[^.]{0,30}\b${ACTORS}\b[^.]{0,40}\bexploit\w*`,
    String.raw`\b${ACTORS} (?:can|could|may|might|to)\b[^.]{0,30}\bexploit\w*`
].join('|'), 'gi');
const EXPLOITED = new RegExp([
    String.raw`\bexploited\b`,
    String.raw`\bactive(?:ly)? exploit`,
    String.raw`\bunder (?:active |widespread )?(?:attack|exploitation)\b`,
    String.raw`\b${ACTORS}\b[^.]{0,30}\bexploit(?:s|ing)?\b`,
    String.raw`\bexploitation in the wild\b`,
    String.raw`\b(?:suspected|used) in (?:targeted )?attacks\b`
].join('|'), 'i');

const NO_FIX = /\bunpatched\b|\bno (?:patch|fix)|\b(?:patch|fix)(?:es)?\b[^.]{0,30}\b(?:scheduled|due|expected|pending|planned|not (?:yet )?available)\b|\b(?:patch|fix)(?:es)?\b[^.]{0,20}\b(?:days?|weeks?) away\b|\bstill (?:has|have) no (?:patch|fix)|\bprepar\w+ (?:security )?(?:fix|patch)|\bwithout a (?:fix|patch)\b/i;
const FIX = /\b(?:patche[sd]|(?<!\bthe )fixe[sd]|hotfix|upgrade to|security updates?|(?:update|patch|fix)(?:es|s)? (?:is |are |has been |have been )?(?:now )?(?:available|released))\b/i;
const SCORE = /CVSS[^\d]{0,30}(?:[34](?:\.\d)?[^\d.]{1,25})?(10(?:\.0)?|\d\.\d)(?!\d)/i;
const CVSS_VERSIONS = ['2.0', '3.0', '3.1', '4.0'];

const textOf = a => `${a.title || ''}. ${a.contentSnippet || ''}`;
const levelOf = a => ({ critical: 3, high: 2, medium: 1 })[String(a.severity).toLowerCase()] || 0;

export function factsOf(article) {
    const text = textOf(article);
    const cves = [...new Set((text.match(/CVE-\d{4}-\d{4,7}/gi) || []).map(c => c.toUpperCase()))];
    const flaw = FLAW.test(text);
    const score = text.match(SCORE)?.[1];
    const facts = {
        flaw,
        cves,
        exploited: Boolean(article.isKEV) || (flaw && EXPLOITED.test(text.replace(HYPOTHETICAL, ' '))),
        fix: !flaw ? null : NO_FIX.test(text) ? 'pending' : FIX.test(text) ? 'available' : null,
        score: score && !CVSS_VERSIONS.includes(score) ? Number(score) : null
    };
    return { ...facts, urgency: (facts.exploited ? 4 : 0) + levelOf(article) + (facts.score >= 9 ? 1 : 0) };
}

const COMMON = new Set('about after against also amid attack attacks attackers been breach breaches critical could data exploit exploited exploits firm flaw flaws from hackers have into malware more multiple over patch patches ransomware says security severity software target targeting targets that their they this update updates using vulnerabilities vulnerability warns were what when will with zero-day zero-days'.split(' '));
const FILLER = new Set('about after against also been from have into more multiple over says that their they this were what when will with your'.split(' '));
const titleWords = title => new Set((title.toLowerCase().match(/[\p{L}\d][\p{L}\d.-]{3,}/gu) || []).map(w => w.replace(/[.-]+$/, '')).filter(w => !FILLER.has(w) && !/^20\d\d$/.test(w)));
const wordsOf = title => new Set([...titleWords(title)].filter(w => !COMMON.has(w) && !/^cve-/.test(w)));

// Names shared by unrelated stories even when few titles carry them.
const NOT_TELLING = new Set('daily news week weekly report explained christmas easter january february march april june july august september october november december monday tuesday wednesday thursday friday android windows chrome linux python github europe european america american china chinese russia russian iran iranian korea korean ukraine japan japanese india indian swedish british'.split(' '));
/** Names (Coinbase, PaperCut) are capitalised in a title and never written in lower case anywhere in the corpus. Names in many titles (Microsoft) say little. */
function rareNames(corpus) {
    const plain = new Set(corpus.flatMap(a => textOf(a).match(/(?<![\p{L}\d./@-])\p{Ll}[\p{L}\d]{3,}/gu) || []));
    const count = new Map();
    const namesOf = title => new Set((title.match(/(?<![\p{L}\d-])\p{Lu}[\p{L}\d]{3,}/gu) || []).map(w => w.toLowerCase()).filter(w => !plain.has(w)));
    for (const a of corpus) for (const n of namesOf(a.title || '')) count.set(n, (count.get(n) || 0) + 1);
    return title => new Set([...namesOf(title)].filter(n => count.get(n) <= 10 && !NOT_TELLING.has(n)));
}

function clusterStories(articles, corpus) {
    const namesOf = rareNames(corpus);
    const items = articles.map(a => ({ a, words: wordsOf(a.title || ''), all: new Set([...titleWords(a.title || '')].map(w => w.replace(/s$/, ''))), names: namesOf(a.title || ''), ms: Date.parse(a.pubDate) || 0 }));
    const seenIn = new Map();
    for (const { words } of items) for (const w of words) seenIn.set(w, (seenIn.get(w) || 0) + 1);
    const weight = w => Math.log((items.length + 1) / seenIn.get(w));
    const total = words => [...words].reduce((n, w) => n + weight(w), 0);
    const same = (x, y) => {
        // An article listing many CVEs is a round-up, not a report of one of them.
        if (x.a.cves.length <= 3 && y.a.cves.length <= 3 && x.a.cves.some(c => y.a.cves.includes(c))) return true;
        // Vendor advisories reuse the same title wording, so only their CVE numbers can match.
        if (x.a.section === 'advisories' || y.a.section === 'advisories') return false;
        if (x.a.cves.length && y.a.cves.length) return false;
        if (Math.abs(x.ms - y.ms) > 4 * DAY) return false;
        // One name alone is too little: a company can be in several unrelated stories in the same week.
        const named = [...x.names].filter(n => y.names.has(n));
        if (named.length > 1 || (named.length && [...x.all].some(w => y.all.has(w) && !named.some(n => n.replace(/s$/, '') === w)))) return true;
        const shared = [...x.words].filter(w => y.words.has(w));
        return shared.length > 1 && total(shared) / Math.min(total(x.words), total(y.words)) >= 0.4;
    };
    const groups = [];
    for (const item of items) {
        const group = groups.find(g => same(g[0], item));
        if (group) group.push(item); else groups.push([item]);
    }
    return groups.map(g => g.map(i => i.a));
}

/** News reports that look like the same event, by link: `story` names the group, `isRepeat` marks all but the newest. */
export function relatedReports(articles) {
    const news = articles.filter(a => isReporting(a) && a.section !== 'advisories').map(a => ({ ...a, cves: factsOf(a).cves }));
    return new Map(clusterStories(news, news).filter(g => g.length > 1)
        .flatMap(g => g.map((a, i) => [a.link, { story: g[0].link, ...(i > 0 && { isRepeat: true }) }])));
}

/** Reports of the same event become one story that names every source. The most urgent report leads. */
export function groupStories(articles, corpus = articles) {
    return clusterStories(articles, corpus).map(all => {
        // An article may mention an old listed CVE in passing, so only a listing from around the same time describes the story.
        const kev = all.find(a => a.isKEV && Date.parse(a.pubDate) - Date.parse(a.kevDateAdded) < 30 * DAY);
        const { isKEV: _k, kevId: _i, kevDateAdded: _d, kevAction: _a, kevDueDate: _u, ...lead } = all[0];
        return {
            ...lead,
            ...(kev && { isKEV: true, kevId: kev.kevId, kevDateAdded: kev.kevDateAdded, kevAction: kev.kevAction, kevDueDate: kev.kevDueDate }),
            cves: [...new Set(all.flatMap(a => a.cves))].slice(0, 6),
            exploited: all.some(a => a.exploited),
            // Reports can disagree while a fix is being prepared, so the newest one that says decides.
            fix: all.filter(a => a.fix).sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate))[0]?.fix ?? null,
            score: Math.max(0, ...all.map(a => a.score || 0)) || null,
            sources: [...new Set(all.map(a => a.source))],
            reports: all.filter((a, i) => i > 0 && a.source !== lead.source && all.findIndex(b => b.source === a.source) === i).slice(0, 5).map(({ title, link, source }) => ({ title, link, source }))
        };
    });
}

const slim = ({ title, link, pubDate, contentSnippet, severity, source, sources, cves, exploited, fix, score, isKEV, kevId, kevDateAdded, kevAction, kevDueDate, intelCategory }) =>
    ({ title, link, pubDate, contentSnippet, severity, source, sources, cves, exploited, fix, score, isKEV, kevId, kevDateAdded, kevAction, kevDueDate, intelCategory });
const ROUNDUP = /\bCISA adds\b|\bround-?up\b|\brecap\b|\bweekly\b|\bveckobrev\b|\btrends?\b|\blessons\b|\bweek in\b|\bpatch tuesday\b|\bnewsletter\b|\bdaily\b.{0,30}\b(?:news|headlines|podcast)\b|\bstormcast\b|\bin other news\b/i;
const isReporting = a => !a.victim && a.section !== 'research' && !ROUNDUP.test(a.title || '');

/** The last week's most urgent stories: used in attacks, or rated Critical or High. Newer ones win ties. */
export function urgentStories(articles, { now = Date.now(), limit = 7, tactic = null } = {}) {
    const ranked = articles
        .filter(a => isReporting(a) && a.section !== 'advisories' && Date.parse(a.pubDate) <= now && Date.parse(a.pubDate) > now - 7 * DAY)
        .filter(a => !tactic || a.mitreTactics?.some(t => t.id === tactic))
        .map(a => ({ ...a, ...factsOf(a) }))
        .filter(a => tactic || a.exploited || levelOf(a) >= 2)
        .map(a => ({ ...a, rank: a.urgency - (now - Date.parse(a.pubDate)) / (2 * DAY) }))
        .sort((a, b) => b.rank - a.rank);
    return groupStories(ranked, articles).slice(0, limit).map(slim);
}

/** Browser makers list each Chromium flaw on its own. The ones not used in attacks become one row, so they do not bury the rest. */
function foldChromium(rows) {
    const same = rows.filter(r => !r.exploited && /^Chromium CVE-/.test(r.title));
    if (same.length < 2) return rows;
    const newest = same.reduce((a, b) => (Date.parse(b.pubDate) > Date.parse(a.pubDate) ? b : a));
    const fold = {
        ...newest,
        title: `Chrome and other Chromium browsers: ${same.length} flaws, none reported in attacks`,
        contentSnippet: `${same.length} flaws listed one by one by ${[...new Set(same.flatMap(r => r.sources))].join(', ')}. The link opens the newest.`,
        severity: same.reduce((a, b) => (levelOf(b) > levelOf(a) ? b : a)).severity,
        cves: [...new Set(same.flatMap(r => r.cves))],
        score: Math.max(0, ...same.map(r => r.score || 0)) || null,
        fix: same.every(r => r.fix === 'available') ? 'available' : null,
        sources: [...new Set(same.flatMap(r => r.sources))],
        reports: []
    };
    return [...rows.filter(r => !same.includes(r)), fold];
}

/** One row per flaw from the last 30 days of articles, plus CISA's exploited entries from the same period that no article covers. */
export function listFlaws(articles, kev = [], now = Date.now()) {
    const rows = groupStories(articles.filter(a => isReporting(a) && Date.parse(a.pubDate) > now - 30 * DAY).map(a => ({ ...a, ...factsOf(a) }))
        .filter(a => a.cves.length || (a.flaw && a.intelCategory === 'vuln-disclosure')), articles);
    const covered = new Set(rows.flatMap(r => r.cves));
    const extra = kev.filter(k => !covered.has(k.id) && Date.parse(k.date) > now - 30 * DAY).map(k => ({
        title: k.title, link: k.link, pubDate: k.date, contentSnippet: k.summary, source: 'CISA KEV', sources: ['CISA KEV'], cves: [k.id],
        exploited: true, fix: null, score: null, isKEV: true, kevId: k.id, kevDateAdded: k.date, kevAction: k.action, kevDueDate: k.dueDate
    }));
    const impactOf = impactReader(articles, kev);
    const order = r => (r.exploited ? 2 : 0) + (r.fix === 'available' ? 1 : 0);
    return [...foldChromium(rows), ...extra]
        .sort((a, b) => order(b) - order(a) || (Date.parse(b.pubDate) || 0) - (Date.parse(a.pubDate) || 0))
        .map(r => ({ ...slim(r), kind: kindOf(r), reports: r.reports, impact: impactOf(r) }));
}
