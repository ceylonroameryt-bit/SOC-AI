/**
 * routes/dashboard.js
 * Authoritative unified snapshot API for SOC Mission Control.
 * Reflects authentic, measured telemetry backed by PostgreSQL / In-Memory DAO.
 * Strictly honors global time range filter (24h, 7d, 30d, all).
 */

import express from 'express';
import { getArticleStats, getSourceHealthCounts, getLatestCollectionRun, hasDatabase } from '../db/db.js';
import { getKev } from '../services/updatesService.js';
import { getFeedHealthStats } from '../services/feedHealthService.js';
import { getHeatmapData, getTactics } from '../services/mitreService.js';

import { getNews } from '../services/newsService.js';
import { buildTrends } from '../services/trendsService.js';
import { urgentStories } from '../services/storyFacts.js';

const router = express.Router();

/** GET /api/dashboard/trends - chart totals for the overview page (?time=24h|7d|30d|all) */
router.get('/trends', async (req, res) => {
    try {
        const articles = await getNews({ limit: 10000, timeRange: 'all' });
        res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
        res.json(buildTrends(articles, req.query.time || req.query.range));
    } catch (err) {
        console.error('[DASHBOARD TRENDS ERROR]', err);
        res.status(500).json({ success: false, code: 'TRENDS_ERROR', error: 'Failed to build overview data.' });
    }
});

/** GET /api/dashboard/today - the front page (?tactic=TA0001 lists that tactic's stories instead of the most urgent) */
router.get('/today', async (req, res) => {
    try {
        const tactic = getTactics().find(t => t.id === req.query.tactic)?.id;
        const articles = await getNews({ limit: 10000, timeRange: 'all' });
        const since = days => articles.filter(a => Date.parse(a.pubDate) > Date.now() - days * 86400000);
        const heat = getHeatmapData();
        const { days, victims } = buildTrends(articles, '30d');
        res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
        res.json({
            articles24h: since(1).filter(a => !a.victim).length,
            urgent: urgentStories(articles, { tactic }),
            tactics: getTactics().map(t => ({ id: t.id, name: t.name, count: heat.filter(h => h.tacticId === t.id).reduce((n, h) => n + h.hitCount, 0) })),
            days: days.slice(-14),
            victims: victims.slice(0, 4),
            victims7d: since(7).filter(a => a.victim).length,
            // Each feed is limited to its newest entries, so when all of them are this recent there may be more.
            victimsCapped: articles.some(a => a.victim) && articles.filter(a => a.victim).length === since(7).filter(a => a.victim).length
        });
    } catch (err) {
        console.error('[DASHBOARD TODAY ERROR]', err);
        res.status(500).json({ success: false, code: 'TODAY_ERROR', error: 'Failed to build the front page.' });
    }
});

let lastSnapshotCache = null;
let lastSnapshotKey = '';
let lastSnapshotTime = 0;
const CACHE_TTL_MS = 15 * 1000; // 15 seconds

/**
 * Derive authoritative pipeline health state from actual collection evidence
 */
function derivePipelineState({ sourceCounts, articleStats, latestRun }) {
    if (latestRun?.state === 'failed') {
        return {
            status: 'COLLECTION_FAILURE',
            state: 'COLLECTION_FAILURE',
            label: 'Collection Run Failed',
            color: 'text-red-700 bg-red-50 border-red-200',
            dot: 'bg-red-500'
        };
    }

    if (sourceCounts.healthy === 0 && sourceCounts.degraded === 0 && sourceCounts.failed === 0) {
        return {
            status: 'NO_DATA',
            state: 'NO_DATA',
            label: 'Telemetry Pending',
            color: 'text-slate-700 bg-slate-100 border-slate-200',
            dot: 'bg-slate-400'
        };
    }

    if (sourceCounts.failed > 0 || sourceCounts.degraded > 0) {
        return {
            status: 'DEGRADED',
            state: 'DEGRADED',
            label: `Pipeline Degraded (${sourceCounts.degraded + sourceCounts.failed} feeds failing)`,
            color: 'text-amber-800 bg-amber-50 border-amber-200',
            dot: 'bg-amber-500'
        };
    }

    if (articleStats.total === 0) {
        return {
            status: 'NO_DATA',
            state: 'NO_DATA',
            label: 'No Intel In Window',
            color: 'text-blue-800 bg-blue-50 border-blue-200',
            dot: 'bg-blue-400'
        };
    }

    if (articleStats.latestIngestion) {
        const elapsedHours = (Date.now() - new Date(articleStats.latestIngestion).getTime()) / (1000 * 60 * 60);
        if (elapsedHours > 6) {
            return {
                status: 'STALE',
                state: 'STALE',
                label: 'Ingestion Stale (>6h)',
                color: 'text-amber-800 bg-amber-50 border-amber-200',
                dot: 'bg-amber-500'
            };
        }
    }

    return {
        status: 'LIVE',
        state: 'LIVE',
        label: 'Live Telemetry Active',
        color: 'text-emerald-800 bg-emerald-50 border-emerald-200',
        dot: 'bg-emerald-500'
    };
}

/**
 * GET /api/dashboard/snapshot
 * High-speed unified snapshot for all mission control telemetry.
 * Strictly respects ?time= (24h, 7d, 30d, all).
 */
router.get('/snapshot', async (req, res) => {
    try {
        const now = Date.now();
        const forceRefresh = req.query.refresh === 'true';
        const timeRange = (req.query.time || req.query.range || '24h').toLowerCase();
        const validTimeRange = ['24h', '7d', '30d', 'all'].includes(timeRange) ? timeRange : '24h';
        const isDemoEnabled = process.env.ENABLE_DEMO_DATA === 'true';

        const cacheKey = `${validTimeRange}:${isDemoEnabled}`;
        if (!forceRefresh && lastSnapshotCache && lastSnapshotKey === cacheKey && (now - lastSnapshotTime < CACHE_TTL_MS)) {
            res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
            return res.json(lastSnapshotCache);
        }

        // Fetch real database telemetry concurrently
        const [articleStats, sourceCounts, latestRun, kev] = await Promise.all([
            getArticleStats(validTimeRange, isDemoEnabled),
            hasDatabase() ? getSourceHealthCounts() : getFeedHealthStats(),
            getLatestCollectionRun(),
            getKev()
        ]);

        const activeTechniques = getHeatmapData().filter(t => t.hitCount > 0);
        const pipeline = derivePipelineState({ sourceCounts, articleStats, latestRun });

        const snapshot = {
            generatedAt: new Date().toISOString(),
            reportingWindow: validTimeRange,
            timeRange: validTimeRange,
            isStale: pipeline.state === 'STALE',
            pipeline,
            lastSuccessfulIngestion: articleStats.latestIngestion || latestRun?.last_successful_article_write || null,
            latestPublication: articleStats.latestPublication || null,
            news: {
                totalInWindow: articleStats.total,
                latestCount: articleStats.total,
                total24h: articleStats.total,
                critical: articleStats.critical,
                high: articleStats.high,
                medium: articleStats.medium,
                low: articleStats.low,
                informational: articleStats.informational,
            },
            sources: {
                registered: sourceCounts.registered,
                configured: sourceCounts.configured || sourceCounts.registered,
                enabled: sourceCounts.enabled,
                healthy: sourceCounts.healthy,
                degraded: sourceCounts.degraded,
                failed: sourceCounts.failed,
                stale: sourceCounts.stale,
                unknown: sourceCounts.unknown,
                disabled: sourceCounts.disabled,
            },
            latestCollectionRun: latestRun ? {
                runId: latestRun.run_id,
                trigger: latestRun.trigger,
                startedAt: latestRun.started_at,
                completedAt: latestRun.completed_at,
                durationMs: latestRun.duration_ms,
                state: latestRun.state,
                sourcesAttempted: latestRun.sources_attempted,
                sourcesSucceeded: latestRun.sources_succeeded,
                sourcesFailed: latestRun.sources_failed,
                articlesAccepted: latestRun.articles_accepted,
                articlesRejected: latestRun.articles_rejected,
            } : null,
            mitre: {
                activeTactics: new Set(activeTechniques.map(t => t.tacticId)).size,
                activeTechniques: activeTechniques.length,
                frameworkVersion: 'v16 Enterprise',
            },
            kev: {
                total: kev.items.length,
                lastUpdated: kev.fetchedAt,
                featured: kev.items.slice(0, 5).map(k => ({ id: k.id, description: k.title, vendor: k.vendor, isKEV: true, dateAdded: k.date })),
            },
            environment: {
                appMode: process.env.APP_MODE || 'production',
                isDemoEnabled,
            }
        };

        lastSnapshotCache = snapshot;
        lastSnapshotKey = cacheKey;
        lastSnapshotTime = now;

        res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
        res.json(snapshot);

    } catch (err) {
        console.error('[DASHBOARD SNAPSHOT ERROR]', err);
        if (lastSnapshotCache) {
            return res.json({
                ...lastSnapshotCache,
                isStale: true,
                staleReason: 'Using last-known-good telemetry snapshot due to refresh error',
            });
        }
        res.status(500).json({
            success: false,
            code: 'SNAPSHOT_ERROR',
            error: 'Failed to generate dashboard snapshot',
            message: err.message
        });
    }
});

export default router;
