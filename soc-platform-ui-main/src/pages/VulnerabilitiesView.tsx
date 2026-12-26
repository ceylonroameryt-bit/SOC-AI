import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import { saveCsv } from '../utils/download';

type Flaw = {
    title: string; link: string; pubDate: string | null; sources: string[]; cves: string[];
    exploited: boolean; fix: 'available' | 'pending' | null; score: number | null; kevId?: string; kevDateAdded?: string;
};
const PAGE = 50;
const FIX = { available: 'Available', pending: 'Not out yet' };
const FILTERS = [
    { key: '', label: 'All', keep: () => true },
    { key: 'attack', label: 'Under attack', keep: (f: Flaw) => f.exploited },
    { key: 'fix', label: 'Fix available', keep: (f: Flaw) => f.fix === 'available' },
];
const day = (d: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'No date';
const Label = ({ children }: { children: string }) => <span className="md:hidden text-slate-600">{children}: </span>;

export default function VulnerabilitiesView() {
    const [params, setParams] = useSearchParams();
    const [flaws, setFlaws] = useState<Flaw[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [shown, setShown] = useState(PAGE);
    const query = params.get('q') || '';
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
        return (flaws || []).filter(f => !q || `${f.title} ${f.cves.join(' ')} ${f.sources.join(' ')}`.toLowerCase().includes(q));
    }, [flaws, query]);
    const list = matches.filter(filter.keep);
    const download = () => saveCsv('vulnerabilities', ['Flaw', 'CVEs', 'In use by attackers', 'On CISA list since', 'Fix', 'Score', 'Reported', 'Sources', 'Link'],
        list.map(f => [f.title, f.cves.join(' '), f.exploited ? 'Yes' : 'Not reported', f.kevDateAdded, f.fix ? FIX[f.fix] : 'Not recorded', f.score, f.pubDate?.slice(0, 10), f.sources.join('; '), f.link]));

    return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-5">
            <PageHeader title="Vulnerabilities" note="Flaws under attack come first, then the ones you can fix today.">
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
                            {f.label}{flaws && ` ${matches.filter(f.keep).length}`}
                        </button>
                    ))}
                </div>
            </div>

            {failed ? <p role="alert" className="panel p-8 text-sm text-slate-700">The list could not be loaded. Reload the page in a minute to try again.</p>
                : !flaws ? <p role="status" className="panel p-8 text-sm text-slate-600">Loading vulnerabilities…</p>
                    : list.length === 0 ? <p role="status" className="panel p-8 text-sm text-slate-700">Nothing here matches your filters.</p> : (
                        <>
                            <div className="panel overflow-hidden">
                                <table className="w-full text-sm text-left text-slate-900 max-md:block">
                                    <thead className="max-md:sr-only text-xs text-slate-700">
                                        <tr>{['Flaw', 'In use by attackers', 'Fix', 'Score', 'Reported'].map((h, i) => <th key={h} scope="col" className={`px-4 py-3 font-semibold whitespace-nowrap ${i === 0 ? 'w-1/2' : ''}`}>{h}</th>)}</tr>
                                    </thead>
                                    <tbody className="max-md:block">
                                        {list.slice(0, shown).map(f => (
                                            <tr key={f.link + f.title} className="border-t border-sky-100 align-top max-md:first:border-t-0 max-md:flex max-md:flex-wrap max-md:gap-x-4 max-md:gap-y-1 max-md:p-4">
                                                <td className="md:px-4 md:py-3 max-md:basis-full min-w-0">
                                                    <a href={f.link} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-900 hover:underline break-words">{f.title}</a>
                                                    <span className="block text-xs text-slate-600 mt-1 break-words">
                                                        {f.cves.length === 0 ? 'No CVE listed yet' : f.cves.map((c, i) => <span key={c}>{i > 0 && ', '}<Link to={`/investigate?ioc=${c}`} className="underline hover:text-blue-700">{c}</Link></span>)}
                                                        {' · '}{f.sources.slice(0, 2).join(', ')}{f.sources.length > 2 && ` and ${f.sources.length - 2} more`}
                                                    </span>
                                                </td>
                                                <td className="md:px-4 md:py-3 whitespace-nowrap max-md:basis-full max-md:my-1">
                                                    <Label>In use by attackers</Label>
                                                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${f.exploited ? 'bg-blue-900 text-white' : 'bg-slate-200 text-[#334155]'}`} title={f.kevDateAdded ? `On the CISA exploited list since ${day(f.kevDateAdded)}` : undefined}>{f.exploited ? 'Yes' : 'Not reported'}</span>
                                                </td>
                                                <td className={`md:px-4 md:py-3 whitespace-nowrap ${f.fix ? 'font-semibold' : 'text-slate-600'}`}><Label>Fix</Label>{f.fix ? FIX[f.fix] : 'Not recorded'}</td>
                                                <td className={`md:px-4 md:py-3 whitespace-nowrap ${f.score ? 'font-semibold' : 'text-slate-600'}`}><Label>Score</Label>{f.score ? f.score.toFixed(1) : 'Not scored'}</td>
                                                <td className="md:px-4 md:py-3 whitespace-nowrap">{day(f.pubDate)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p role="status" className="text-sm text-slate-600">{Math.min(shown, list.length)} of {list.length} shown</p>
                                {shown < list.length && <button type="button" onClick={() => setShown(shown + PAGE)} className="btn-outline">Show more</button>}
                            </div>
                            <p className="text-xs text-slate-600 max-w-3xl">“In use by attackers” comes from the CISA exploited list or from a report of attacks. Fixes and scores are read from the wording of the articles, so check the vendor’s advisory before you act.</p>
                        </>
                    )}
        </div>
    );
}
