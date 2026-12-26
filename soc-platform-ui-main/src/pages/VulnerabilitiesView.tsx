import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppWindow, CloudCog, Factory, FileQuestion, Globe, LayoutGrid, MonitorSmartphone, PanelsTopLeft, Router, Search, Server } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import CategoryRail from '../components/ui/CategoryRail';
import CopyButton from '../components/ui/CopyButton';
import { impactLines } from '../components/workspace/Impact';
import type { IntelligenceRecord } from '../components/workspace/ReportDetailPanel';
import { storyText } from '../components/workspace/StoryCard';
import StoryDrawer from '../components/workspace/StoryDrawer';
import { saveCsv } from '../utils/download';

type Flaw = IntelligenceRecord & { sources: string[]; cves: string[]; kind: string; reports: IntelligenceRecord[] };
const PAGE = 50;
const PREVIEW = 5;
// The groups come from the server (flawKinds.js), by the product named in the title.
const KINDS = [
    { id: 'network', label: 'Firewalls and network', icon: Router },
    { id: 'devices', label: 'Computers and phones', icon: MonitorSmartphone },
    { id: 'servers', label: 'Business servers', icon: Server },
    { id: 'web', label: 'Websites', icon: PanelsTopLeft },
    { id: 'cloud', label: 'Cloud and developer', icon: CloudCog },
    { id: 'browsers', label: 'Web browsers', icon: Globe },
    { id: 'apps', label: 'Desktop and chat apps', icon: AppWindow },
    { id: 'industrial', label: 'Smart and industrial', icon: Factory },
    { id: 'other', label: 'Other reports', icon: FileQuestion },
];
const FIX = { available: 'Available', pending: 'Not out yet' };
const FILTERS = [
    { key: '', label: 'All', keep: () => true },
    { key: 'attack', label: 'Under attack', keep: (f: Flaw) => f.exploited },
    { key: 'fix', label: 'Fix available', keep: (f: Flaw) => f.fix === 'available' },
];
const day = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'No date';
const Label = ({ children }: { children: string }) => <span className="md:hidden text-slate-600">{children}: </span>;
const factsOf = (f: Flaw): [string, string][] => ([
    ['Used by attackers', f.exploited ? `Yes${f.kevDateAdded ? `, on the CISA list since ${day(f.kevDateAdded)}` : ''}` : 'Not reported'],
    ['Fix', f.fix ? FIX[f.fix] : 'Not recorded'],
    ['CVSS score', f.score ? f.score.toFixed(1) : 'Not scored'],
    ['CISA deadline', f.kevDueDate ? `${day(f.kevDueDate)} (for US agencies)` : ''],
    ['CISA says', f.kevAction ?? ''],
] as [string, string][]).filter(([, value]) => value);

const FlawTable = ({ flaws, label, onOpen }: { flaws: Flaw[]; label: string; onOpen: (f: Flaw) => void }) => (
    <div className="panel overflow-hidden">
        <table aria-label={label} className="w-full text-sm text-left text-slate-900 max-md:block">
            <thead className="max-md:sr-only text-xs text-slate-700">
                <tr>{['Flaw', 'Used by attackers', 'Fix', 'Score', 'Reported', 'Copy'].map((h, i) => <th key={h} scope="col" className={`px-3 first:pl-4 py-3 font-semibold whitespace-nowrap ${i === 0 ? 'w-1/2' : ''}`}>{h === 'Copy' ? <span className="sr-only">{h}</span> : h}</th>)}</tr>
            </thead>
            <tbody className="max-md:block">
                {flaws.map(f => {
                    const affects = f.impact ? impactLines(f.impact).filter(([name]) => name !== 'How many').map(([, value]) => value).join('. ') : '';
                    return (
                        <tr key={f.link + f.title} className="relative border-t border-sky-100 align-top hover:bg-sky-50 max-md:first:border-t-0 max-md:flex max-md:flex-wrap max-md:gap-x-4 max-md:gap-y-1 max-md:p-4">
                            <td className="md:pl-4 md:pr-3 md:py-3 max-md:basis-full min-w-0">
                                <button type="button" onClick={() => onOpen(f)} className="text-left font-semibold text-slate-900 hover:underline break-words after:absolute after:inset-0">{f.title}</button>
                                {affects && <span className="block text-slate-700 mt-1 break-words">{affects}</span>}
                                <span className="block text-xs text-slate-600 mt-1 break-words">
                                    {f.cves.length === 0 ? 'No CVE listed yet' : `${f.cves.slice(0, 2).join(', ')}${f.cves.length > 2 ? ` and ${f.cves.length - 2} more` : ''}`}
                                    {' · '}{f.sources.slice(0, 2).join(', ')}{f.sources.length > 2 && ` and ${f.sources.length - 2} more`}
                                </span>
                            </td>
                            <td className="md:px-3 md:py-3 whitespace-nowrap max-md:basis-full max-md:my-1">
                                <Label>Used by attackers</Label>
                                <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${f.exploited ? 'bg-[#a81422] text-[#ffffff]' : 'bg-slate-200 text-[#334155]'}`}>{f.exploited ? 'Yes' : 'Not reported'}</span>
                            </td>
                            <td className={`md:px-3 md:py-3 whitespace-nowrap ${f.fix ? 'font-semibold' : 'text-slate-600'}`}><Label>Fix</Label>{f.fix ? FIX[f.fix] : 'Not recorded'}</td>
                            <td className={`md:px-3 md:py-3 whitespace-nowrap ${f.score ? 'font-semibold' : 'text-slate-600'}`}><Label>Score</Label>{f.score ? f.score.toFixed(1) : 'Not scored'}</td>
                            <td className="md:px-3 md:py-3 whitespace-nowrap">{day(f.pubDate)}</td>
                            <td className="md:px-3 md:py-2 max-md:basis-full max-md:mt-2"><span className="relative z-10 inline-block"><CopyButton label="Copy" about={f.title} getText={() => storyText(f, factsOf(f))} /></span></td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    </div>
);

export default function VulnerabilitiesView() {
    const [params, setParams] = useSearchParams();
    const [flaws, setFlaws] = useState<Flaw[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [shown, setShown] = useState(PAGE);
    const [selected, setSelected] = useState<Flaw | null>(null);
    const close = useCallback(() => setSelected(null), []);
    const query = params.get('q') || '';
    const kind = KINDS.find(k => k.id === params.get('kind'));
    const filter = FILTERS.find(f => f.key === params.get('filter')) ?? FILTERS[0];

    useEffect(() => {
        const ctrl = new AbortController();
        fetch(`${API_BASE}/api/news/flaws`, { signal: ctrl.signal })
            .then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
            .then(d => setFlaws(d.items))
            .catch(e => { if (e.name !== 'AbortError') setFailed(true); });
        return () => ctrl.abort();
    }, []);

    const update = (key: string, value: string) => {
        setParams(prev => {
            const next = new URLSearchParams(prev);
            if (value) next.set(key, value); else next.delete(key);
            return next;
        }, { replace: true });
        setShown(PAGE);
    };

    const matches = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (flaws || []).filter(f => !q || `${f.title} ${f.cves.join(' ')} ${f.sources.join(' ')} ${f.impact?.systems.join(' ') ?? ''}`.toLowerCase().includes(q));
    }, [flaws, query]);
    const kept = matches.filter(filter.keep);
    const groups = KINDS.map(k => ({ ...k, items: kept.filter(f => f.kind === k.id) }));
    const list = kind ? kept.filter(f => f.kind === kind.id) : kept;
    const inKind = kind ? matches.filter(f => f.kind === kind.id) : matches;
    const download = () => saveCsv('vulnerabilities', ['Flaw', 'Group', 'Affects', 'CVEs', 'Used by attackers', 'On CISA list since', 'Fix', 'Score', 'Reported', 'Sources', 'Link'],
        list.map(f => [f.title, KINDS.find(k => k.id === f.kind)?.label, f.impact ? [...f.impact.companies, ...f.impact.systems].join('; ') : '', f.cves.join(' '), f.exploited ? 'Yes' : 'Not reported', f.kevDateAdded, f.fix ? FIX[f.fix] : 'Not recorded', f.score, f.pubDate?.slice(0, 10), f.sources.join('; '), f.link]));

    return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-5">
            <PageHeader title="Vulnerabilities" note="Grouped by what you own. Flaws under attack come first. Press one for details.">
                <button type="button" onClick={download} disabled={!list.length} className="btn-outline disabled:opacity-50">Download CSV</button>
            </PageHeader>

            <div className="flex flex-wrap gap-2">
                <label className="relative flex-1 basis-64">
                    <span className="sr-only">Filter by product or CVE</span>
                    <Search aria-hidden="true" className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input type="search" value={query} onChange={e => update('q', e.target.value)} placeholder="Filter by product or CVE" className="field w-full pl-9" />
                </label>
                <div role="group" aria-label="Flaws shown" className="flex flex-wrap gap-2">
                    {FILTERS.map(f => (
                        <button key={f.key} type="button" aria-pressed={f === filter} onClick={() => update('filter', f.key)} className="btn-outline max-sm:px-3">
                            {f.label}{flaws && ` ${inKind.filter(f.keep).length}`}
                        </button>
                    ))}
                </div>
            </div>

            {failed ? <p role="alert" className="panel p-8 text-sm text-slate-700">The list could not be loaded. Reload the page in a minute to try again.</p>
                : !flaws ? <p role="status" className="panel p-8 text-sm text-slate-600">Loading vulnerabilities…</p>
                    : (
                        <div className="grid lg:grid-cols-[15.5rem_minmax(0,1fr)] gap-6 items-start">
                            <CategoryRail value={kind?.id ?? ''} onChange={id => update('kind', id)}
                                items={[{ id: '', label: 'All groups', icon: LayoutGrid, count: kept.length }, ...groups.map(g => ({ id: g.id, label: g.label, icon: g.icon, count: g.items.length }))]} />
                            <div className="space-y-6 min-w-0">
                                {list.length === 0 ? <p role="status" className="panel p-8 text-sm text-slate-700">Nothing here matches your filters.</p>
                                    : kind ? (
                                        <section aria-label={kind.label} className="space-y-3">
                                            <h2 className="text-xl font-semibold text-slate-900">{kind.label}</h2>
                                            <FlawTable flaws={list.slice(0, shown)} label={kind.label} onOpen={setSelected} />
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <p role="status" className="text-sm text-slate-600">{Math.min(shown, list.length)} of {list.length} shown</p>
                                                {shown < list.length && <button type="button" onClick={() => setShown(shown + PAGE)} className="btn-outline">Show more</button>}
                                            </div>
                                        </section>
                                    ) : groups.filter(g => g.items.length > 0).map(g => (
                                        <section key={g.id} aria-label={g.label}>
                                            <div className="flex items-center justify-between gap-3 mb-1">
                                                <h2 className="text-xl font-semibold text-slate-900">{g.label}</h2>
                                                {g.items.length > PREVIEW && <button type="button" onClick={() => { update('kind', g.id); document.getElementById('main-content')?.scrollTo(0, 0); }} aria-label={`See all ${g.items.length} in ${g.label}`} className="min-h-11 text-sm font-semibold text-blue-700 hover:underline">See all {g.items.length}</button>}
                                            </div>
                                            <FlawTable flaws={g.items.slice(0, PREVIEW)} label={g.label} onOpen={setSelected} />
                                        </section>
                                    ))}
                                <p className="text-xs text-slate-600 max-w-3xl">“Used by attackers” comes from the CISA exploited list or from a report of attacks. Groups, fixes and scores are read from the wording of the articles, so check the vendor’s advisory before you act.</p>
                            </div>
                        </div>
                    )}

            {selected && <StoryDrawer key={selected.link} record={selected} others={selected.reports} facts={factsOf(selected)} onClose={close} />}
        </div>
    );
}
