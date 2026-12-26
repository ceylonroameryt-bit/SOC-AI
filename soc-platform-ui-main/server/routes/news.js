/**
 * routes/news.js
 * Express router for Threat Intelligence Articles & Taxonomy Filtering.
 * Backed by PostgreSQL authoritative store and respects the global time range filter.
 */

import express from 'express';
import { getNews, fetchAndProcessNews, getSeverityStats } from '../services/newsService.js';

import { impactReader } from '../services/impactFacts.js';
import { factsOf, listFlaws, relatedReports } from '../services/storyFacts.js';
import { getKev } from '../services/updatesService.js';
import { requireCronAuth } from '../utils/auth.js';

const router = express.Router();

/**
 * GET /api/news
 * Returns paginated intelligence articles filtered by severity, category, intelCategory, timeRange, and keyword search.
 */
router.get('/', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit, 10) || 50;
        const offset = parseInt(req.query.offset, 10) || 0;
        const severity = req.query.severity || null;
        const category = req.query.category || null;
        const intelCategory = req.query.intelCategory || null;
        const timeRange = (req.query.time || req.query.range || 'all').toLowerCase();
        const q = req.query.q || null;
        const isDemoEnabled = process.env.ENABLE_DEMO_DATA === 'true';

        const news = await getNews({
            limit,
            offset,
            severity,
            category,
            intelCategory,
            timeRange,
            q,
            isDemoEnabled
        });

        res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
        const related = relatedReports(news);
        const impactOf = impactReader(news, (await getKev()).items);
        res.json(news.map(a => ({ ...a, ...factsOf(a), impact: impactOf(a), ...related.get(a.link) })));
    } catch (err) {
        console.error('[NEWS ROUTE] Error retrieving news feed:', err);
        res.status(500).json({ success: false, code: 'FETCH_ERROR', error: 'Failed to retrieve news feed.' });
    }
});

/**
 * GET /api/news/flaws
 * One row per vulnerability: whether attackers use it, whether a fix is out, and any score the article states.
 */
router.get('/flaws', async (req, res) => {
    try {
        const [articles, kev] = await Promise.all([getNews({ limit: 4000, timeRange: 'all' }), getKev()]);
        res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
        res.json({ items: listFlaws(articles, kev.items) });
    } catch (err) {
        console.error('[NEWS FLAWS]', err);
        res.status(500).json({ success: false, code: 'FLAWS_ERROR', error: 'Failed to list vulnerabilities.' });
    }
});

/**
 * POST /api/news/refresh
 * Protected feed collection trigger.
 * Rejects unauthenticated requests to prevent anonymous denial-of-service on external feeds.
 */
router.post('/refresh', requireCronAuth, async (req, res) => {
    try {
        const news = await fetchAndProcessNews();
        res.json({ success: true, count: news.length, message: 'Feeds successfully collected and indexed.' });
    } catch (err) {
        console.error('[NEWS REFRESH ERROR]', err);
        res.status(500).json({ success: false, code: 'REFRESH_ERROR', error: 'Failed to refresh feeds.', details: err.message });
    }
});

/**
 * GET /api/news/stats
 * Returns severity aggregation counts for the selected time window.
 */
router.get('/stats', async (req, res) => {
    try {
        const timeRange = (req.query.time || req.query.range || 'all').toLowerCase();
        const stats = await getSeverityStats(timeRange);
        res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
        res.json(stats);
    } catch (err) {
        console.error('[NEWS STATS ERROR]', err);
        res.status(500).json({ success: false, code: 'STATS_ERROR', error: 'Failed to retrieve severity statistics.' });
    }
});

export default router;
