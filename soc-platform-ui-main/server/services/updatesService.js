import Parser from 'rss-parser';

const KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const CACHE_MS = 60 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;
const MAX_PER_FEED = 300;

const FIREWALL_VENDORS = /^(fortinet|palo alto networks|sonicwall|check point|sophos|juniper|watchguard|zyxel)$/i;
const FIREWALL_PRODUCTS = /firewall|firepower|\bASA\b|adaptive security appliance|\bFTD\b|\bFMC\b|threat defense|pfsense|netscaler/i;

const text = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const httpsLink = value => /^https?:\/\//i.test(value || '') ? value.replace(/^http:/i, 'https:') : null;
const cvesIn = value => [...new Set((String(value).match(/CVE-\d{4}-\d{4,7}/gi) || []).map(c => c.toUpperCase()))];
export const isFirewall = (vendor, product) => FIREWALL_VENDORS.test(vendor) || FIREWALL_PRODUCTS.test(product);

export function parseKev(raw) {
    return JSON.parse(raw).vulnerabilities.map(v => ({
        id: v.cveID,
        title: v.vulnerabilityName,
        vendor: v.vendorProject,
        product: v.product,
        date: v.dateAdded,
        summary: text(v.shortDescription),
        action: text(v.requiredAction),
        dueDate: v.dueDate || null,
        exploited: true,
        ransomware: v.knownRansomwareCampaignUse === 'Known',
        severity: null,
        cves: [v.cveID],
        link: `https://nvd.nist.gov/vuln/detail/${v.cveID}`,
        source: 'CISA KEV',
        group: isFirewall(v.vendorProject, `${v.product} ${v.vulnerabilityName}`) ? 'firewall' : 'system'
    }));
}

const advisoryFeed = (vendor, group, keep = () => true) => async raw => {
    const feed = await new Parser().parseString(raw.replace(/^\uFEFF/, ''));
    return feed.items.filter(i => i.title && keep(i.title)).map(i => {
        const summary = text(i.content || i.contentSnippet || i.summary);
        const date = new Date(i.isoDate || i.pubDate || i.date || i['dc:date'] || NaN);
        return {
            id: i.title.match(/^(CVE-\d{4}-\d+|PAN-SA-\d{4}-\d+|USN-[\d-]+|DSA-[\d-]+)/)?.[0] || i.guid || i.link,
            title: text(i.title).replace(/\s*\(Severity:[^)]*\)/i, ''),
            vendor,
            product: null,
            date: isNaN(date) ? null : date.toISOString().slice(0, 10),
            summary: summary.slice(0, 1200),
            action: null,
            dueDate: null,
            exploited: false,
            ransomware: false,
            severity: i.title.match(/\(Severity:\s*(\w+)/i)?.[1]?.toLowerCase() || null,
            cves: cvesIn(`${i.title} ${summary}`),
            link: httpsLink(i.link),
            source: vendor,
            group
        };
    }).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, MAX_PER_FEED);
};

/** Vendor advisories that CISA lists as exploited carry its deadline; the remaining CISA entries are listed on their own. */
export function mergePatches(kev, advisories) {
    const byCve = new Map(kev.map(k => [k.id, k]));
    const covered = new Set();
    const merged = advisories.map(a => {
        const match = a.cves.map(c => byCve.get(c)).find(Boolean);
        if (!match) return a;
        if (a.id === match.id) covered.add(match.id);
        return { ...a, exploited: true, ransomware: match.ransomware, action: match.action, dueDate: match.dueDate };
    });
    return [...merged, ...kev.filter(k => !covered.has(k.id))].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

const ipNumber = (a, b, c, d) => a * 2 ** 24 + b * 2 ** 16 + c * 256 + d;
const RESERVED = [[0, 0, 8], [10, 0, 8], [100, 64, 10], [127, 0, 8], [169, 254, 16], [172, 16, 12], [192, 168, 16], [224, 0, 3]]
    .map(([a, b, bits]) => [ipNumber(a, b, 0, 0), ipNumber(a, b, 0, 0) + 2 ** (32 - bits)]);

/** Users paste these into firewalls, so reject anything malformed, wider than /8, or overlapping private or reserved space. */
export const isBlockable = address => {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/.exec(address || '');
    if (!m) return false;
    const [a, b, c, d] = m.slice(1, 5).map(Number);
    const bits = m[5] === undefined ? 32 : Number(m[5]);
    if ([a, b, c, d].some(n => n > 255) || bits < 8 || bits > 32) return false;
    const size = 2 ** (32 - bits);
    const start = Math.floor(ipNumber(a, b, c, d) / size) * size;
    return !RESERVED.some(([from, to]) => start < to && from < start + size);
};

/** Feeds sometimes repeat an entry; the first one, which is the newest advisory, is kept. */
export const dedupe = items => {
    const seen = new Set();
    return items.filter(i => {
        const key = i.id || `${i.address}:${i.port}`;
        return !seen.has(key) && seen.add(key);
    });
};

const ipEntry = entry => ({ port: null, country: null, network: null, lastSeen: null, link: null, ...entry });
export const parseCompromisedIps = raw => raw.split(/\s+/).filter(isBlockable)
    .map(address => ipEntry({ address, threat: 'Compromised host', source: 'Emerging Threats' }));
export const parseDrop = raw => raw.split('\n').filter(l => l.includes('"cidr"')).map(l => JSON.parse(l)).filter(r => isBlockable(r.cidr))
    .map(r => ipEntry({ address: r.cidr, threat: 'Hijacked or criminal network', source: 'Spamhaus DROP', link: `https://check.spamhaus.org/sbl/query/${encodeURIComponent(r.sblid)}` }));
export const parseFeodo = raw => JSON.parse(raw).filter(r => isBlockable(r.ip_address)).map(r => ipEntry({
    address: r.ip_address, port: r.port, threat: `${r.malware} control server`, country: r.country, network: r.as_name,
    lastSeen: r.last_online, source: 'Feodo Tracker', link: `https://feodotracker.abuse.ch/browse/host/${encodeURIComponent(r.ip_address)}/`
}));

const PATCH_FEEDS = [
    { name: 'CISA KEV', url: KEV_URL, parse: parseKev },
    { name: 'Fortinet', url: 'https://filestore.fortinet.com/fortiguard/rss/ir.xml', parse: advisoryFeed('Fortinet', 'firewall') },
    { name: 'Palo Alto Networks', url: 'https://security.paloaltonetworks.com/rss.xml', parse: advisoryFeed('Palo Alto Networks', 'firewall') },
    { name: 'Cisco', url: 'https://sec.cloudapps.cisco.com/security/center/psirtrss20/CiscoSecurityAdvisory.xml', parse: advisoryFeed('Cisco', 'firewall', t => FIREWALL_PRODUCTS.test(t)) },
    { name: 'Microsoft', url: 'https://api.msrc.microsoft.com/update-guide/rss', parse: advisoryFeed('Microsoft', 'system') },
    { name: 'Ubuntu', url: 'https://ubuntu.com/security/notices/rss.xml', parse: advisoryFeed('Ubuntu', 'system') },
    { name: 'Debian', url: 'https://www.debian.org/security/dsa-long', parse: advisoryFeed('Debian', 'system') }
];
const IP_FEEDS = [
    { name: 'Emerging Threats', url: 'https://rules.emergingthreats.net/blockrules/compromised-ips.txt', parse: parseCompromisedIps },
    { name: 'Spamhaus DROP', url: 'https://www.spamhaus.org/drop/drop_v4.json', parse: parseDrop },
    { name: 'Feodo Tracker', url: 'https://feodotracker.abuse.ch/downloads/ipblocklist.json', parse: parseFeodo }
];

const cache = new Map();
/** Each feed is cached for an hour; a failed refresh keeps the last good copy and is reported as failed. */
async function load(feed) {
    const hit = cache.get(feed.name);
    if (hit && Date.now() < hit.retryAt) return hit;
    let next;
    try {
        const res = await fetch(feed.url, { signal: AbortSignal.timeout(9000), headers: { 'User-Agent': 'TacticLensBot/1.0 (+https://tacticlens.co.uk/bot)' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const items = dedupe(await feed.parse(await res.text()));
        if (!items.length) throw new Error('feed was empty');
        next = { items, fetchedAt: new Date().toISOString(), ok: true, retryAt: Date.now() + CACHE_MS };
    } catch (err) {
        console.error(`[UPDATES] ${feed.name}: ${err.message}`);
        next = { items: hit?.items || [], fetchedAt: hit?.fetchedAt || null, ok: false, retryAt: Date.now() + RETRY_MS };
    }
    cache.set(feed.name, next);
    return next;
}

const status = (feeds, results) => feeds.map((f, i) => ({ name: f.name, ok: results[i].ok, count: results[i].items.length, fetchedAt: results[i].fetchedAt }));

/** The CISA known-exploited catalog, newest first. */
export async function getKev() {
    const { items, fetchedAt } = await load(PATCH_FEEDS[0]);
    return { items: [...items].sort((a, b) => (b.date || '').localeCompare(a.date || '')), fetchedAt };
}

export async function getPatches(group) {
    const feeds = PATCH_FEEDS;
    const results = await Promise.all(feeds.map(load));
    const [kev, ...advisories] = results.map(r => r.items);
    return {
        items: mergePatches(kev, advisories.flat()).filter(i => i.group === group),
        sources: status(feeds, results).filter(s => s.name === 'CISA KEV' || (['Fortinet', 'Palo Alto Networks', 'Cisco'].includes(s.name) === (group === 'firewall')))
    };
}

export async function getIpList() {
    const results = await Promise.all(IP_FEEDS.map(load));
    return { items: results.flatMap(r => r.items), sources: status(IP_FEEDS, results) };
}
