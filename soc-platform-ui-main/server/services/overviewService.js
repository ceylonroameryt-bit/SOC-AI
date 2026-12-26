import { buildTrends } from './trendsService.js';
import { factsOf, listFlaws } from './storyFacts.js';

const DAY = 24 * 60 * 60 * 1000;
const isSerious = a => /^(critical|high)$/i.test(a.severity || '');
const ranked = (map, limit) => [...map.values()].sort((a, b) => b.count - a.count).slice(0, limit);

/** Totals for the front page. Gang claims are counted apart from articles, because they are not reporting. */
export function buildOverview(all, kev = [], now = Date.now()) {
    const past = all.filter(a => Date.parse(a.pubDate) <= now);
    const within = (items, days, skip = 0) => items.filter(a => Date.parse(a.pubDate) > now - (days + skip) * DAY && Date.parse(a.pubDate) <= now - skip * DAY);
    const claims = past.filter(a => a.victim);
    const articles = past.filter(a => !a.victim);
    const week = within(articles, 7);

    const topics = new Map();
    for (const a of week) {
        if (a.section && a.section !== 'news') continue;
        const id = !a.intelCategory || a.intelCategory === 'needs-classification' ? 'general-security-news' : a.intelCategory;
        const t = topics.get(id) || { id, count: 0, serious: 0 };
        t.count++;
        if (isSerious(a)) t.serious++;
        topics.set(id, t);
    }

    const listed = new Map(kev.map(k => [k.id, k]));
    const cves = new Map();
    for (const a of week) {
        const { cves: named, exploited } = factsOf(a);
        if (named.length > 3) continue; // a round-up, not a report on one flaw
        for (const id of named) {
            const f = cves.get(id) || { id, title: listed.get(id)?.title || a.title, exploited: listed.has(id), sites: new Set() };
            f.sites.add(a.source);
            f.exploited ||= exploited && named.length === 1;
            cves.set(id, f);
        }
    }
    const reported = new Map([...cves].map(([id, { sites, ...f }]) => [id, { ...f, count: sites.size }]));

    const gangs = new Map();
    for (const { victim } of claims) gangs.set(victim.group, { name: victim.group, count: (gangs.get(victim.group)?.count || 0) + 1 });

    const today = new Date(now).toISOString().slice(0, 10);
    const until = new Date(now + 14 * DAY).toISOString().slice(0, 10);
    const dueFlaws = kev.filter(k => k.dueDate >= today && k.dueDate <= until).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const due = new Map();
    for (const { id, vendor, product, dueDate, ransomware } of dueFlaws) {
        const key = `${vendor}|${product}|${dueDate}`;
        const d = due.get(key) || { vendor, product, dueDate, ransomware: false, ids: [] };
        d.ids.push(id);
        d.ransomware ||= ransomware;
        due.set(key, d);
    }

    return {
        articles24h: within(articles, 1).length,
        articlesDayBefore: within(articles, 1, 1).length,
        serious24h: within(articles, 1).filter(isSerious).length,
        underAttack: listFlaws(all, kev, now).filter(f => f.exploited).length,
        claims24h: within(claims, 1).length,
        days: buildTrends(articles, '30d', now).days.slice(-14),
        topics: ranked(topics, 12),
        reportedFlaws: ranked(reported, 6).filter(f => f.count > 1),
        gangs: ranked(gangs, 6),
        gangTotal: gangs.size,
        claimTotal: claims.length,
        claimsSince: claims.length ? claims.reduce((min, a) => (a.pubDate < min ? a.pubDate : min), claims[0].pubDate) : null,
        dueTotal: dueFlaws.length,
        dueToday: dueFlaws.filter(k => k.dueDate === today).length,
        due: [...due.values()].slice(0, 5)
    };
}
