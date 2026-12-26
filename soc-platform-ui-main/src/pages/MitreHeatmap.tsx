import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';

type Technique = { techniqueId: string; name: string; tacticName: string; hitCount: number };
type Tactic = { id: string; name: string; techniques: Technique[] };

const STEPS = [
    { min: 100, cls: 'bg-blue-900 text-white' },
    { min: 20, cls: 'bg-blue-600 text-white' },
    { min: 5, cls: 'bg-blue-300 text-[#111827]' },
    { min: 1, cls: 'bg-blue-100 text-[#111827]' },
    { min: 0, cls: 'bg-slate-100 text-[#475569]' },
];
const heat = (count: number) => STEPS.find(s => count >= s.min)!.cls;
const sentence = (name: string) => name[0] + name.slice(1).toLowerCase();
const get = (path: string) => fetch(`${API_BASE}${path}`).then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); });

export default function MitreHeatmap() {
    const [tactics, setTactics] = useState<Tactic[] | null>(null);
    const [covered, setCovered] = useState<Set<string> | null>(null);
    const [failed, setFailed] = useState(false);
    const [filter, setFilter] = useState<'all' | 'news' | 'gaps'>('all');
    const [picked, setPicked] = useState('');

    useEffect(() => {
        get('/api/mitre/heatmap').then(d => setTactics(d.tactics)).catch(() => setFailed(true));
        // A rule tagged T1003.001 covers part of T1003
        get('/api/rules/sigma')
            .then((d: { rules: { tags: string[] }[] }) => setCovered(new Set(d.rules.flatMap(r => r.tags).flatMap(t => t.match(/t\d{4}/i)?.[0].toUpperCase() ?? []))))
            .catch(err => console.error('Rules could not be loaded:', err));
    }, []);

    if (!tactics) return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-5">
            <PageHeader title="ATT&CK coverage" />
            {failed ? <p role="alert" className="panel p-8 text-sm text-slate-700">The page could not be loaded. Reload it in a minute to try again.</p>
                : <p role="status" className="panel p-8 text-sm text-slate-600">Loading techniques…</p>}
        </div>
    );

    const all = tactics.flatMap(t => t.techniques);
    const inNews = (t: Technique) => t.hitCount > 0;
    const isGap = (t: Technique) => inNews(t) && covered !== null && !covered.has(t.techniqueId);
    const keep = { all: () => true, news: inNews, gaps: isGap }[filter];
    const gaps = all.filter(isGap).sort((a, b) => b.hitCount - a.hitCount).slice(0, 5);
    const selected = all.find(t => t.techniqueId === picked) ?? all.reduce((a, b) => (b.hitCount > a.hitCount ? b : a));

    return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-5">
            <PageHeader title="ATT&CK coverage" note="Which techniques the news talks about, and which of them you have a rule for.">
                <div role="group" aria-label="Techniques shown" className="flex flex-wrap gap-2">
                    <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')} className="btn-outline">All {all.length}</button>
                    <button type="button" aria-pressed={filter === 'news'} onClick={() => setFilter('news')} className="btn-outline">In the news {all.filter(inNews).length}</button>
                    <button type="button" aria-pressed={filter === 'gaps'} onClick={() => setFilter('gaps')} disabled={!covered} className="btn-outline disabled:opacity-50">News but no rule {covered && all.filter(isGap).length}</button>
                </div>
            </PageHeader>

            <div className="grid lg:grid-cols-[minmax(0,1fr)_15rem] gap-6 items-start">
                <div className="panel divide-y divide-sky-100 max-lg:order-2">
                    {tactics.map(t => ({ ...t, techniques: t.techniques.filter(keep) })).filter(t => t.techniques.length > 0).map(t => (
                        <section key={t.id} aria-label={t.name} className="sm:flex items-center gap-4 p-2.5 sm:pl-4">
                            <h2 className="sm:w-28 flex-shrink-0 text-sm font-semibold text-slate-900 leading-tight max-sm:mb-2">{sentence(t.name)}</h2>
                            <ul className="flex-1 grid gap-1.5 grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]">
                                {t.techniques.map(tech => (
                                    <li key={tech.techniqueId}>
                                        <button type="button" aria-pressed={tech === selected} onClick={() => setPicked(tech.techniqueId)}
                                            className={`w-full h-full min-h-16 flex flex-col justify-between gap-1 p-2 rounded text-left text-xs ${heat(tech.hitCount)} ${tech === selected ? 'outline outline-2 outline-offset-2 outline-[#0F172A]' : ''}`}>
                                            <span className="leading-tight">{tech.name}</span>
                                            <span className="flex items-center justify-between font-bold">
                                                {tech.hitCount ? tech.hitCount.toLocaleString() : 'None'}
                                                {covered?.has(tech.techniqueId) && <><Check className="w-3.5 h-3.5" aria-hidden="true" /><span className="sr-only">, has a Sigma rule</span></>}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>

                <aside className="space-y-6 max-lg:order-1">
                    <section aria-live="polite" className="panel p-4 space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 leading-tight">{selected.name}</h2>
                        <p className="text-sm text-slate-600"><a href={`https://attack.mitre.org/techniques/${selected.techniqueId}/`} target="_blank" rel="noopener noreferrer" className="underline">{selected.techniqueId}</a>, {sentence(selected.tacticName)}</p>
                        <p className="text-base font-semibold text-slate-900">{selected.hitCount ? `${selected.hitCount.toLocaleString()} ${selected.hitCount === 1 ? 'article mentions' : 'articles mention'} it` : 'No articles mention it'}</p>
                        {covered && <p className="text-sm text-slate-700">{covered.has(selected.techniqueId) ? 'A Sigma rule in the library covers at least part of this technique.' : 'No Sigma rule in the library covers this technique yet.'}</p>}
                        <div className="flex flex-wrap gap-2">
                            {selected.hitCount > 0 && <Link to={`/mitre-news?technique=${selected.techniqueId}`} className="btn-primary">Read the news</Link>}
                            {covered?.has(selected.techniqueId) && <Link to={`/investigate?rule=${selected.techniqueId}#rules`} className="btn-outline">See the rule</Link>}
                        </div>
                    </section>

                    {gaps.length > 0 && (
                        <section aria-label="Biggest gaps" className="max-lg:hidden">
                            <h2 className="text-base font-semibold text-slate-900">Biggest gaps</h2>
                            <p className="text-sm text-slate-600 mb-2">Most news, no Sigma rule in the library</p>
                            <ul className="border-y border-sky-200 divide-y divide-sky-200">
                                {gaps.map(t => (
                                    <li key={t.techniqueId}>
                                        <button type="button" onClick={() => setPicked(t.techniqueId)} className="w-full min-h-11 flex items-center justify-between gap-3 text-left text-sm hover:underline">
                                            <span className="font-semibold text-slate-900">{t.name}</span><span className="text-slate-700">{t.hitCount.toLocaleString()}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    <div className="text-xs text-slate-700">
                        <div className="flex gap-0.5" aria-hidden="true">{[...STEPS].reverse().map(s => <span key={s.min} className={`h-3 flex-1 ${s.cls}`} />)}</div>
                        <p className="flex justify-between mt-1"><span>No articles</span><span>100 or more</span></p>
                        <p className="mt-2">A tick means a Sigma rule exists.</p>
                    </div>
                </aside>
            </div>
            <p className="text-xs text-slate-600">Matches are found by keywords in each article. MITRE ATT&amp;CK® is a registered trademark of The MITRE Corporation.</p>
        </div>
    );
}
