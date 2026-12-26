import crypto from 'crypto';
import { articleKey } from './articleIdentity.js';
import { exportFeedHealth, getUniqueSources } from './feedHealthService.js';
import { executeIngestionCycle } from './ingestion/ingestionEngine.js';
import { enrichArticleWithMitre } from './mitreService.js';
import { getKev } from './updatesService.js';

const MAX_ARTICLES = 4000;
const MAX_PER_SOURCE = 200; // one bulk feed (Microsoft lists thousands of CVEs) must not push the others out
const KEEP_PER_SOURCE = 3; // a quiet source still shows its latest articles, however old
const MAX_AGE_DAYS = 60;
const MAX_SNIPPET = 500;
const REUSE_MS = 5 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** Opt-in: with no database, collect the public feeds on request and share the result through the CDN cache. */
export const liveCollectionEnabled = () => process.env.LIVE_COLLECTION === 'true' &&
    !(process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || process.env.POSTGRES_URL);

const SECTIONS = { Vulnerabilities: 'advisories', Government: 'advisories', Tools: 'research', Academic: 'research', Research: 'research' };

/** Where an article belongs on the News page. Leak-site posts are gang claims, so they are never mixed in with reporting. */
export function sectionOf(article) {
    const [, group, name] = /^\W*(.+?) has just published a new victim\s*:\s*(.+)$/u.exec(article.title || '') || [];
    return group ? { section: 'victims', victim: { group, name } } : { section: SECTIONS[article.sourceCategory] || 'news' };
}

/** Some feeds carry their whole history. Only what can reach the page is worth processing. */
export function recentItems(items, now = Date.now()) {
    return items
        .map(item => ({ item, ms: Date.parse(item.pubDate) || 0 }))
        .sort((a, b) => b.ms - a.ms)
        .filter(({ ms }, i) => i < KEEP_PER_SOURCE || (i < MAX_PER_SOURCE && ms > now - MAX_AGE_DAYS * DAY))
        .map(({ item }) => item);
}

/** Newest first, trimmed, with stable ids and the CISA known-exploited flag taken from the catalog itself. */
export function buildLiveArticles(records, kev = [], collectedAt = new Date().toISOString()) {
    const kevById = new Map(kev.map(k => [k.id, k]));
    const perSource = {};
    const sorted = records
        .map(({ content, canonicalUrl, mitreTechniques, classificationReason, taxonomyVersion, isSimulated, environment, ...a }) => {
            const cve = (`${a.title} ${a.contentSnippet || ''}`.match(/CVE-\d{4}-\d{4,7}/gi) || []).map(c => c.toUpperCase()).find(c => kevById.has(c));
            const listed = kevById.get(cve);
            return {
                ...a,
                ...sectionOf(a),
                id: crypto.createHash('sha256').update(articleKey(a)).digest('hex').slice(0, 24),
                contentSnippet: (a.contentSnippet || '').slice(0, MAX_SNIPPET),
                ingestedAt: collectedAt,
                pubDate: a.dateAnomaly ? null : a.pubDate, // a future date is a publisher error, not breaking news
                ...(listed && { isKEV: true, kevId: cve, kevDateAdded: listed.date, kevAction: listed.action, kevDueDate: listed.dueDate })
            };
        })
        .sort((a, b) => (Date.parse(b.pubDate) || 0) - (Date.parse(a.pubDate) || 0))
        .map(a => ({ a, nth: perSource[a.source] = (perSource[a.source] || 0) + 1 }))
        .filter(({ nth }) => nth <= MAX_PER_SOURCE);
    let room = MAX_ARTICLES - sorted.filter(({ nth }) => nth <= KEEP_PER_SOURCE).length;
    return sorted.filter(({ nth }) => nth <= KEEP_PER_SOURCE || room-- > 0).map(({ a }) => a);
}

async function collect() {
    const records = [];
    const kev = await getKev(); // before the feeds: parsing them would starve this large download
    const summary = await executeIngestionCycle({
        trigger: 'live', concurrency: 80, timeoutMs: 7000, maxRetries: 0, selectItems: recentItems,
        store: article => { records.push(article); return { id: article.link, isInserted: true }; }
    });
    if (!records.length) throw new Error('No feed returned any articles');

    const articles = buildLiveArticles(records, kev.items, summary.completedAt);
    const recent = {};
    for (const a of articles) if (Date.parse(a.pubDate) > Date.now() - DAY) recent[a.source] = (recent[a.source] || 0) + 1;
    const names = new Map(getUniqueSources().map(s => [s.id, s.name]));
    return {
        version: 1,
        publishedAt: summary.completedAt,
        articles,
        health: exportFeedHealth().map(h => ({ ...h, itemsLast24Hours: recent[names.get(h.sourceId)] || 0 })),
        runs: [{
            run_id: summary.runId, trigger: 'live', state: summary.state,
            started_at: summary.startedAt, completed_at: summary.completedAt, duration_ms: summary.durationMs,
            sources_attempted: summary.sourcesAttempted, sources_succeeded: summary.sourcesSucceeded, sources_failed: summary.sourcesFailed,
            articles_accepted: summary.articlesInserted, articles_rejected: summary.articlesDuplicates + summary.articlesRejected
        }]
    };
}

let last = null;
let pending = null;
/** Reused for a few minutes and single-flight, so repeated requests cannot hammer the publishers. */
export async function collectLiveSnapshot() {
    if (last && Date.now() - last.at < REUSE_MS) return last.snapshot;
    pending ??= collect().then(snapshot => { last = { at: Date.now(), snapshot }; return snapshot; }).finally(() => { pending = null; });
    return pending;
}

/** ATT&CK tags are added after transfer to keep the cached copy small. */
export async function readLiveSnapshot() {
    const snapshot = await fetchLiveSnapshot();
    return { ...snapshot, articles: snapshot.articles.map(enrichArticleWithMitre) };
}

/** Every server instance reads the same CDN-cached collection; without a public address it collects for itself. */
async function fetchLiveSnapshot() {
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    if (host) {
        try {
            const res = await fetch(`https://${host}/api/live-snapshot`, { signal: AbortSignal.timeout(45000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        } catch (err) {
            console.error('[LIVE] Shared collection unavailable, collecting here:', err.message);
        }
    }
    return collectLiveSnapshot();
}

export async function liveSnapshotRoute(req, res) {
    if (!liveCollectionEnabled()) return res.status(404).json({ error: 'Live collection is not enabled.' });
    try {
        const snapshot = await collectLiveSnapshot();
        res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600, stale-if-error=86400');
        res.json(snapshot);
    } catch (err) {
        console.error('[LIVE]', err.message);
        res.setHeader('Cache-Control', 'no-store');
        res.status(503).json({ error: 'The news feeds could not be read. Please retry shortly.' });
    }
}
