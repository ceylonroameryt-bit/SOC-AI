const DAY = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = { '24h': 1, '7d': 7, '30d': 30 };
const MAX_CHART_DAYS = 90;

const top = (items, field, limit) => {
    const counts = new Map();
    for (const item of items) if (item[field]) counts.set(item[field], (counts.get(item[field]) || 0) + 1);
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, limit);
};

/** Chart totals from real articles. Windows end at the newest article so a dated snapshot still charts. */
export function buildTrends(articles, timeRange = 'all', now = Date.now()) {
    const dated = articles
        .map(a => ({ ...a, ms: Date.parse(a.pubDate || a.published_at) }))
        .filter(a => a.ms <= now)
        .sort((a, b) => b.ms - a.ms);
    const newest = dated[0]?.ms ?? null;
    const span = WINDOW_DAYS[timeRange];
    const items = span ? dated.filter(a => a.ms > newest - span * DAY) : dated;

    const days = new Map();
    if (items.length) {
        const end = Math.floor(newest / DAY);
        const start = Math.max(Math.floor(items[items.length - 1].ms / DAY), end - MAX_CHART_DAYS + 1);
        for (let d = start; d <= end; d++) days.set(d, { date: new Date(d * DAY).toISOString().slice(0, 10), critical: 0, high: 0, medium: 0, low: 0 });
        for (const a of items) {
            const day = days.get(Math.floor(a.ms / DAY));
            const sev = String(a.severity || '').toLowerCase();
            if (day) day[['critical', 'high', 'medium'].includes(sev) ? sev : 'low']++;
        }
    }

    const latest = list => list.slice(0, 8)
        .map(({ title, link, source, severity, victim, ms }) => ({ title, link, source, severity, victim, pubDate: new Date(ms).toISOString() }));

    return {
        asOf: newest === null ? null : new Date(newest).toISOString(),
        from: items.length ? new Date(items[items.length - 1].ms).toISOString() : null,
        total: items.length,
        sourceCount: new Set(items.map(a => a.source).filter(Boolean)).size,
        severity: top(items, 'severity', 5),
        categories: top(items, 'category', 8),
        sources: top(items, 'source', 8),
        days: [...days.values()],
        priority: latest(items.filter(a => !a.victim && ['critical', 'high'].includes(String(a.severity).toLowerCase()))),
        victims: latest(items.filter(a => a.victim))
    };
}
