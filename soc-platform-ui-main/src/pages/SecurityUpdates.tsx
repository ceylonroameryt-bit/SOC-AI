import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Copy, Download, ExternalLink, Search } from 'lucide-react';
import { API_BASE } from '../config/api';
import { buildBlocklist, FORMATS, type BlocklistFormat } from '../utils/blocklist';

type Patch = {
    id: string; title: string; vendor: string; product: string | null; date: string | null; summary: string;
    action: string | null; dueDate: string | null; exploited: boolean; ransomware: boolean; severity: string | null;
    cves: string[]; link: string | null; source: string;
};
type Ip = { address: string; port: number | null; threat: string; country: string | null; network: string | null; lastSeen: string | null; source: string; link: string | null };
type Source = { name: string; ok: boolean; count: number; fetchedAt: string | null };
type Result = { tab: string; items: (Patch | Ip)[]; sources: Source[] };

const TABS = [
    { key: 'firewall', label: 'Firewall updates', intro: 'Security advisories from firewall vendors, plus firewall flaws CISA says attackers are using.' },
    { key: 'system', label: 'System patches', intro: 'Microsoft, Ubuntu and Debian security updates, plus other products CISA says attackers are exploiting.' },
    { key: 'ips', label: 'Malicious IPs', intro: 'Addresses and network ranges reported by public blocklists. Check them against your own traffic before blocking.' },
] as const;
const PAGE = 50;

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
const isIp = (item: Patch | Ip): item is Ip => 'address' in item;

// Leading = + - @ would run as a formula when the file is opened in a spreadsheet
const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
const downloadCsv = (name: string, items: (Patch | Ip)[]) => {
    const rows = items.map(i => isIp(i)
        ? [i.address, i.port, i.threat, i.country, i.network, i.lastSeen, i.source]
        : [i.id, i.title, i.vendor, i.product, i.date, i.exploited ? 'yes' : '', i.dueDate, i.cves.join(' '), i.action, i.link, i.source]);
    const head = name === 'ips'
        ? ['Address', 'Port', 'Threat', 'Country', 'Network', 'Last seen', 'Source']
        : ['ID', 'Title', 'Vendor', 'Product', 'Date', 'Known exploited', 'CISA due date', 'CVEs', 'Action', 'Link', 'Source'];
    const url = URL.createObjectURL(new Blob(['\uFEFF' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
};

const CopyButton = ({ label, getText, primary }: { label: string; getText: () => string; primary?: boolean }) => {
    const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(getText());
            setState('done');
        } catch {
            setState('failed');
        }
        setTimeout(() => setState('idle'), 2500);
    };
    return (
        <button type="button" onClick={copy} className={`min-h-11 px-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium ${primary ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'border border-sky-200 bg-white text-blue-700 hover:bg-sky-50'}`}>
            <Copy className="w-4 h-4" aria-hidden="true" />
            <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? 'Copy was blocked' : label}</span>
        </button>
    );
};

const patchText = (p: Patch) => [
    p.title,
    `Vendor: ${p.vendor}${p.product ? ` (${p.product})` : ''}`,
    `Date: ${fmt(p.date)}`,
    p.exploited && 'Used in attacks: yes (CISA)',
    p.dueDate && `CISA deadline: ${fmt(p.dueDate)}`,
    p.cves.length > 0 && `CVEs: ${p.cves.join(', ')}`,
    p.summary && `\n${p.summary}`,
    p.action && `\nWhat to do: ${p.action}`,
    p.link && `\n${p.link}`,
].filter(Boolean).join('\n');

const APT_UPDATE = 'sudo apt update && sudo apt upgrade';

const Tag = ({ children, strong }: { children: string; strong?: boolean }) => (
    <span className={`text-xs px-2 py-0.5 rounded-full border ${strong ? 'bg-red-50 text-red-800 border-red-200 font-medium' : 'bg-sky-50 text-slate-700 border-sky-200'}`}>{children}</span>
);

const PatchRow = ({ p }: { p: Patch }) => (
    <li>
        <details className="group">
            <summary className="cursor-pointer px-5 py-4 hover:bg-sky-50">
                <span className="text-sm font-medium text-slate-900 break-words">{p.title}</span>
                <span className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-600">
                    <span>{p.vendor}{p.product ? ` · ${p.product}` : ''} · {fmt(p.date)}</span>
                    {p.exploited && <Tag strong>Used in attacks</Tag>}
                    {p.ransomware && <Tag strong>Used by ransomware</Tag>}
                    {p.severity && <Tag>{`${p.severity[0].toUpperCase()}${p.severity.slice(1)} severity`}</Tag>}
                </span>
            </summary>
            <div className="px-5 pb-5 text-sm text-slate-700 space-y-3">
                {p.summary && <p className="break-words">{p.summary}</p>}
                {p.action && <p className="break-words"><strong className="font-semibold text-slate-900">What to do: </strong>{p.action}</p>}
                {p.dueDate && <p><strong className="font-semibold text-slate-900">CISA deadline for US agencies: </strong>{fmt(p.dueDate)}</p>}
                {p.cves.length > 0 && (
                    <p className="flex flex-wrap gap-x-3 gap-y-1">
                        {p.cves.slice(0, 20).map(c => <Link key={c} to={`/investigate?ioc=${c}`} className="text-blue-700 underline">{c}</Link>)}
                        {p.cves.length > 20 && <span>and {p.cves.length - 20} more</span>}
                    </p>
                )}
                {(p.source === 'Ubuntu' || p.source === 'Debian') && (
                    <p>Update command, installs all pending updates: <code className="font-mono text-xs bg-sky-50 border border-sky-200 rounded px-1.5 py-0.5">{APT_UPDATE}</code></p>
                )}
                {p.link && (
                    <a href={p.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-blue-700 underline">
                        {p.source === 'CISA KEV' ? 'Full details on NVD' : `${p.source} advisory`}<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                )}
                <div className="flex flex-wrap gap-2">
                    <CopyButton label="Copy details" getText={() => patchText(p)} />
                    {(p.source === 'Ubuntu' || p.source === 'Debian') && <CopyButton label="Copy update command" getText={() => APT_UPDATE} />}
                </div>
            </div>
        </details>
    </li>
);

const IpTable = ({ items }: { items: Ip[] }) => (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Malicious IP addresses">
        <table className="w-full text-sm text-left text-slate-700">
            <thead className="text-xs text-slate-600 bg-sky-50">
                <tr>{['Address', 'Threat', 'Country', 'Network', 'Last seen', 'Source'].map(h => <th key={h} scope="col" className="px-5 py-3 font-medium whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
                {items.map(i => (
                    <tr key={`${i.source}${i.address}${i.port}`} className="border-t border-sky-100">
                        <td className="px-5 py-3 font-mono whitespace-nowrap">
                            {i.address.includes('/') ? i.address : <Link to={`/investigate?ioc=${i.address}`} className="text-blue-700 underline">{i.address}</Link>}{i.port ? `:${i.port}` : ''}
                        </td>
                        <td className="px-5 py-3">{i.threat}</td>
                        <td className="px-5 py-3">{i.country || '—'}</td>
                        <td className="px-5 py-3">{i.network || '—'}</td>
                        <td className="px-5 py-3 whitespace-nowrap">{fmt(i.lastSeen)}</td>
                        <td className="px-5 py-3 whitespace-nowrap">{i.link ? <a href={i.link} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">{i.source}</a> : i.source}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

const SecurityUpdates = () => {
    const [params, setParams] = useSearchParams();
    const tab = TABS.find(t => t.key === params.get('tab')) || TABS[0];
    const [result, setResult] = useState<Result | null>(null);
    const [failedTab, setFailedTab] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [group, setGroup] = useState('');
    const [exploitedOnly, setExploitedOnly] = useState(false);
    const [shown, setShown] = useState(PAGE);
    const [format, setFormat] = useState<BlocklistFormat>('plain');

    useEffect(() => {
        const ctrl = new AbortController();
        fetch(`${API_BASE}/api/updates/${tab.key}`, { signal: ctrl.signal })
            .then(res => {
                if (!res.ok) throw new Error(String(res.status));
                return res.json();
            })
            .then(d => { setResult({ ...d, tab: tab.key }); setFailedTab(null); })
            .catch(e => { if (e.name !== 'AbortError') setFailedTab(tab.key); });
        return () => ctrl.abort();
    }, [tab.key]);

    const data = result?.tab === tab.key ? result : null;
    const groups = useMemo(() => [...new Set((data?.items || []).map(i => (isIp(i) ? i.source : i.vendor)))].sort(), [data]);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (data?.items || []).filter(i =>
            (!group || (isIp(i) ? i.source : i.vendor) === group) &&
            (!exploitedOnly || isIp(i) || i.exploited) &&
            (!q || Object.values(i).join(' ').toLowerCase().includes(q)));
    }, [data, query, group, exploitedOnly]);

    const openTab = (key: string) => {
        setParams({ tab: key });
        setQuery(''); setGroup(''); setExploitedOnly(false); setShown(PAGE);
    };
    const field = 'h-11 border border-slate-300 rounded-lg bg-white text-sm text-slate-900';

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <header>
                <h1 className="text-2xl font-semibold text-slate-900">Patches and IPs</h1>
                <p className="text-sm text-slate-600 mt-1">{tab.intro}</p>
            </header>

            <div role="group" aria-label="Choose a list" className="flex flex-wrap gap-2">
                {TABS.map(t => (
                    <button key={t.key} type="button" aria-pressed={t.key === tab.key} onClick={() => openTab(t.key)}
                        className={`min-h-11 px-4 rounded-lg text-sm border ${t.key === tab.key ? 'bg-blue-100 text-blue-900 border-blue-200 font-semibold' : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'}`}>
                        {t.label}
                    </button>
                ))}
            </div>

            {failedTab === tab.key ? (
                <p role="alert" className="bg-white border border-sky-100 rounded-2xl p-8 text-sm text-slate-700">This list could not be loaded. Reload the page in a minute to try again.</p>
            ) : !data ? (
                <p role="status" className="bg-white border border-sky-100 rounded-2xl p-8 text-sm text-slate-600">Loading {tab.label.toLowerCase()}…</p>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-3">
                        <label className="relative flex-1 min-w-[220px]">
                            <span className="sr-only">Search this list</span>
                            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                            <input type="search" value={query} onChange={e => { setQuery(e.target.value); setShown(PAGE); }}
                                placeholder={tab.key === 'ips' ? 'Search an address, threat or country' : 'Search a product, vendor or CVE'} className={`${field} w-full pl-9 pr-3 placeholder:text-slate-500`} />
                        </label>
                        <select aria-label={tab.key === 'ips' ? 'Filter by source' : 'Filter by vendor'} value={group} onChange={e => { setGroup(e.target.value); setShown(PAGE); }} className={`${field} px-3 max-w-full`}>
                            <option value="">{tab.key === 'ips' ? 'All sources' : 'All vendors'}</option>
                            {groups.map(g => <option key={g}>{g}</option>)}
                        </select>
                        {tab.key !== 'ips' && (
                            <label className="flex items-center gap-2 min-h-11 text-sm text-slate-700">
                                <input type="checkbox" checked={exploitedOnly} onChange={e => { setExploitedOnly(e.target.checked); setShown(PAGE); }} className="w-4 h-4" />
                                Used in attacks only
                            </label>
                        )}
                        <button type="button" onClick={() => downloadCsv(tab.key, filtered)} disabled={!filtered.length}
                            className="h-11 px-4 inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-white hover:bg-sky-50 text-blue-700 text-sm font-medium disabled:opacity-50">
                            <Download className="w-4 h-4" aria-hidden="true" />Download CSV
                        </button>
                    </div>

                    {tab.key === 'ips' && filtered.length > 0 && (
                        <section aria-label="Copy for your system" className="bg-white border border-sky-100 rounded-2xl p-5 flex flex-wrap items-end gap-3">
                            <label className="text-sm font-medium text-slate-900">
                                Copy for your system
                                <select value={format} onChange={e => setFormat(e.target.value as BlocklistFormat)} className={`${field} px-3 block mt-1.5 font-normal`}>
                                    {Object.entries(FORMATS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
                                </select>
                            </label>
                            <CopyButton primary label={`Copy ${filtered.length.toLocaleString()} entries`} getText={() => buildBlocklist(format, (filtered as Ip[]).map(i => i.address))} />
                            <p className="text-sm text-slate-600 basis-full">{FORMATS[format].note} Only entries matching your search and source filter are copied. Test on one system first.</p>
                        </section>
                    )}

                    <p role="status" className="text-sm text-slate-600">{filtered.length.toLocaleString()} {tab.key === 'ips' ? 'addresses and ranges' : 'updates'}</p>

                    <div className="bg-white border border-sky-100 rounded-2xl overflow-hidden">
                        {filtered.length === 0 ? <p className="p-8 text-sm text-slate-600">Nothing matches. Try a different search or filter.</p>
                            : tab.key === 'ips' ? <IpTable items={filtered.slice(0, shown) as Ip[]} />
                                : <ul className="divide-y divide-sky-100">{(filtered.slice(0, shown) as Patch[]).map(p => <PatchRow key={`${p.source}${p.id}`} p={p} />)}</ul>}
                    </div>
                    {shown < filtered.length && (
                        <button type="button" onClick={() => setShown(s => s + PAGE)} className="min-h-11 px-4 rounded-lg border border-sky-200 bg-white text-sm text-blue-700 hover:bg-sky-50">Show {Math.min(PAGE, filtered.length - shown)} more</button>
                    )}

                    <section aria-label="Sources" className="text-xs text-slate-600">
                        <h2 className="font-semibold text-slate-700">Sources</h2>
                        <ul className="mt-1 space-y-0.5">
                            {data.sources.map(s => (
                                <li key={s.name}>{s.name}: {s.fetchedAt ? `checked ${new Date(s.fetchedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : 'not available right now'}{!s.ok && s.fetchedAt ? ', latest refresh failed' : ''}</li>
                            ))}
                        </ul>
                    </section>
                </>
            )}
        </div>
    );
};

export default SecurityUpdates;
