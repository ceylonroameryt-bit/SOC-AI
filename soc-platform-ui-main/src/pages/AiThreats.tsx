import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import SeverityBadge from '../components/workspace/SeverityBadge';
import { addCase, caseId, createEntry, loadCases } from '../utils/caseFile';

type Technique = { name: string; evidence: string[]; governance: { ref: string; why: string }[] };
type Report = { id: string; title: string; link: string; source: string; pubDate: string; severity: string | null; summary: string; techniques: { id: string; matched: string }[] };
type Result = { reports: Report[]; techniques: Record<string, Technique> };

const TOOLS_KEY = 'tacticlens-ai-tools';
const PAGE = 30;
const fmt = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const toolMatcher = (tools: string) => {
    const names = tools.split(',').map(t => t.trim()).filter(Boolean);
    if (names.length === 0) return null;
    // Lookarounds instead of \b, so names such as "C++" also match as whole words
    return new RegExp(`(?<!\\w)(?:${names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?!\\w)`, 'i');
};

const AiThreats = () => {
    const navigate = useNavigate();
    const [data, setData] = useState<Result | null>(null);
    const [failed, setFailed] = useState(false);
    const [technique, setTechnique] = useState('');
    const [tools, setTools] = useState(() => localStorage.getItem(TOOLS_KEY) ?? '');
    const [onlyMine, setOnlyMine] = useState(() => !!localStorage.getItem(TOOLS_KEY));
    const [shown, setShown] = useState(PAGE);
    const [caseError, setCaseError] = useState('');

    useEffect(() => {
        const ctrl = new AbortController();
        fetch(`${API_BASE}/api/ai-threats`, { signal: ctrl.signal })
            .then(res => {
                if (!res.ok) throw new Error(String(res.status));
                return res.json();
            })
            .then(setData)
            .catch(e => { if (e.name !== 'AbortError') setFailed(true); });
        return () => ctrl.abort();
    }, []);

    const filtered = useMemo(() => {
        const mine = onlyMine ? toolMatcher(tools) : null;
        return (data?.reports || []).filter(r =>
            (!technique || r.techniques.some(t => t.id === technique)) &&
            (!mine || mine.test(`${r.title} ${r.summary}`)));
    }, [data, technique, tools, onlyMine]);

    const openCase = async (r: Report) => {
        try {
            const existing = loadCases().find(c => c[0].data.link === r.link);
            const file = existing ?? [await createEntry('report', {
                title: r.title, link: r.link, source: r.source, pubDate: r.pubDate, techniques: r.techniques.map(t => t.id).join(', ')
            })];
            if (!existing) addCase(file);
            navigate(`/cases?id=${caseId(file)}`);
        } catch (err) {
            setCaseError(err instanceof Error ? err.message : 'The case could not be opened.');
        }
    };

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <PageHeader title="AI threats" note="Reports about attacks on AI systems, or attacks that use AI. Open one to see what evidence to collect and which rules to review." />

            {failed ? (
                <p role="alert" className="panel p-8 text-sm text-slate-700">AI threats could not be loaded. Reload the page in a minute to try again.</p>
            ) : !data ? (
                <p role="status" className="panel p-8 text-sm text-slate-600">Loading AI threats…</p>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-3">
                        <select aria-label="Filter by technique" className="field" value={technique} onChange={e => { setTechnique(e.target.value); setShown(PAGE); }}>
                            <option value="">All techniques</option>
                            {Object.entries(data.techniques).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
                        </select>
                        <input type="text" aria-label="AI tools you use, separated by commas" placeholder="AI tools you use: Copilot, Claude" className="field flex-1 min-w-[220px]"
                            value={tools} onChange={e => { setTools(e.target.value); localStorage.setItem(TOOLS_KEY, e.target.value); setShown(PAGE); }} />
                        <label className="flex items-center gap-2 min-h-11 text-sm text-slate-700">
                            <input type="checkbox" checked={onlyMine} onChange={e => { setOnlyMine(e.target.checked); setShown(PAGE); }} className="w-4 h-4" />
                            Only my tools
                        </label>
                    </div>

                    <p role="status" className="text-sm text-slate-600">{filtered.length} {filtered.length === 1 ? 'report' : 'reports'}</p>
                    {caseError && <p role="alert" className="text-sm text-red-800">{caseError}</p>}

                    <div className="panel overflow-hidden">
                        {filtered.length === 0 ? <p className="p-8 text-sm text-slate-600">Nothing matches. Try a different technique or tool name.</p> : (
                            <ul className="divide-y divide-sky-100">
                                {filtered.slice(0, shown).map(r => (
                                    <li key={r.id}>
                                        <details>
                                            <summary className="cursor-pointer px-5 py-4 hover:bg-sky-50">
                                                <span className="text-sm font-medium text-slate-900 break-words">{r.title}</span>
                                                <span className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-600">
                                                    <SeverityBadge severity={r.severity} size="sm" />
                                                    <span>{r.source} · {fmt(r.pubDate)}</span>
                                                    {r.techniques.map(t => <span key={t.id} className="px-2 py-0.5 rounded-full border bg-sky-50 text-slate-700 border-sky-200">{data.techniques[t.id].name}</span>)}
                                                </span>
                                            </summary>
                                            <div className="px-5 pb-5 text-sm text-slate-700 space-y-4">
                                                {r.summary && <p className="break-words">{r.summary}</p>}
                                                <div className="flex flex-wrap items-center gap-3">
                                                    <button type="button" className="btn-primary" onClick={() => openCase(r)}>Open a case</button>
                                                    <a href={r.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-blue-700 underline">
                                                        Read the report<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </a>
                                                </div>
                                                {r.techniques.map(({ id, matched }) => {
                                                    const t = data.techniques[id];
                                                    return (
                                                        <section key={id} className="border-t border-sky-100 pt-4 space-y-3">
                                                            <h2 className="font-semibold text-slate-900">
                                                                {t.name}{' '}
                                                                {id.startsWith('AML.') && <a href={`https://atlas.mitre.org/techniques/${id}`} target="_blank" rel="noopener noreferrer" className="font-mono text-xs font-normal text-blue-700 underline">{id}</a>}
                                                            </h2>
                                                            <p>Why this technique: the report says “{matched}”.</p>
                                                            <div className="grid md:grid-cols-2 gap-5">
                                                                <div>
                                                                    <h3 className="font-semibold text-slate-900 mb-1.5">Evidence to collect</h3>
                                                                    <ul className="list-disc pl-5 space-y-1">{t.evidence.map(e => <li key={e}>{e}</li>)}</ul>
                                                                </div>
                                                                <div>
                                                                    <h3 className="font-semibold text-slate-900 mb-1.5">Rules that may apply</h3>
                                                                    <ul className="space-y-1.5">{t.governance.map(g => <li key={g.ref}><strong className="font-semibold text-slate-900">{g.ref}: </strong>{g.why}</li>)}</ul>
                                                                </div>
                                                            </div>
                                                        </section>
                                                    );
                                                })}
                                            </div>
                                        </details>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    {shown < filtered.length && (
                        <button type="button" className="btn-outline" onClick={() => setShown(s => s + PAGE)}>Show {Math.min(PAGE, filtered.length - shown)} more</button>
                    )}
                    <p className="text-xs text-slate-600">
                        Techniques are found by keywords in the title and first lines of each report. Rules are pointers to review, not legal advice. Technique names and IDs come from MITRE ATLAS™, a trademark of The MITRE Corporation.
                    </p>
                </>
            )}
        </div>
    );
};

export default AiThreats;
