import express from 'express';
import { getIpList, getPatches } from '../services/updatesService.js';

const router = express.Router();

const send = async (res, load) => {
    try {
        const data = await load();
        const complete = data.sources.every(s => s.ok);
        res.setHeader('Cache-Control', `public, s-maxage=${complete ? 3600 : 300}, stale-while-revalidate=600`);
        res.json(data);
    } catch (err) {
        console.error('[UPDATES ERROR]', err);
        res.status(500).json({ success: false, code: 'UPDATES_ERROR', error: 'Failed to load security updates.' });
    }
};

// GET /api/updates/firewall | /system | /ips
router.get('/firewall', (req, res) => send(res, () => getPatches('firewall')));
router.get('/system', (req, res) => send(res, () => getPatches('system')));
router.get('/ips', (req, res) => send(res, getIpList));

export default router;
