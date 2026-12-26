import express from 'express';
import { getNews } from '../services/newsService.js';
import { listAiThreats } from '../services/aiThreatsService.js';

const router = express.Router();

// GET /api/ai-threats
router.get('/', async (req, res) => {
    try {
        const articles = await getNews({ limit: 4000, timeRange: 'all' });
        res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
        res.json(listAiThreats(articles));
    } catch (err) {
        console.error('[AI THREATS ERROR]', err);
        res.status(500).json({ success: false, code: 'AI_THREATS_ERROR', error: 'Failed to load AI threats.' });
    }
});

export default router;
