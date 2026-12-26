import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { API_BASE } from '../config/api';
import CopyButton from '../components/ui/CopyButton';
import SeverityBadge from '../components/workspace/SeverityBadge';
import { saveFile } from '../utils/download';

interface Rule {
    id: number;
    name?: string;
    title?: string;
    description?: string;
    level?: string;
    severity?: string;
    tags: string[];
    mitreTechnique?: string;
    raw: string;
}
type Kind = 'sigma' | 'yara';

const nameOf = (r: Rule) => r.title || r.name || 'Untitled rule';
const techniqueOf = (r: Rule) => r.mitreTechnique || r.tags.map(t => t.match(/t\d{4}(?:\.\d{3})?/i)?.[0].toUpperCase()).find(Boolean) || '';

/** Detection rules section of the Investigate page. */
export default function RuleLibrary({ initialSearch = '' }: { initialSearch?: string }) {
    const [kind, setKind] = useState<Kind>('sigma');
    const [rules, setRules] = useState<Record<Kind, Rule[]> | null>(null);
    const [failed, setFailed] = useState(false);
    const [search, setSearch] = useState(initialSearch);

    useEffect(() => {
        const get = (k: Kind) => fetch(`${API_BASE}/api/rules/${k}`).then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); }).then(d => d.rules as Rule[]);
        Promise.all([get('sigma'), get('yara')]).then(([sigma, yara]) => setRules({ sigma, yara })).catch(() => setFailed(true));
    }, []);

    const q = search.trim().toLowerCase();
    const list = (rules?.[kind] || []).filter(r => !q || `${nameOf(r)} ${r.description || ''} ${r.tags.join(' ')} ${techniqueOf(r)}`.toLowerCase().includes(q));

    return (
        <section id="rules" aria-label="Detection rules" className="scroll-mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-slate-900 mr-auto">Detection rules</h2>
                <label className="relative max-sm:basis-full">
                    <span className="sr-only">Search rules</span>
                    <Search aria-hidden="true" className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search rules" className="field w-full pl-9" />
                </label>
                <div role="group" aria-label="Rule type" className="flex gap-2">
                    {(['sigma', 'yara'] as const).map(k => (
                        <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)} className="btn-outline">{k === 'sigma' ? 'Sigma' : 'YARA'} {rules?.[k].length}</button>
                    ))}
                </div>
            </div>
            {failed ? <p role="alert" className="panel p-6 text-sm text-slate-700">The rules could not be loaded. Reload the page in a minute to try again.</p>
                : !rules ? <p role="status" className="panel p-6 text-sm text-slate-600">Loading rules…</p>
                    : list.length === 0 ? <p role="status" className="panel p-6 text-sm text-slate-700">No rules match your search.</p> : (
                        <ul className="panel divide-y divide-sky-100">
                            {list.map(r => (
                                <li key={`${kind}${r.id}`} className="p-4 flex flex-wrap md:flex-nowrap items-start gap-x-4 gap-y-3">
                                    <span className="md:w-20 flex-shrink-0"><SeverityBadge severity={r.level || r.severity} /></span>
                                    <div className="flex-1 min-w-0 max-md:basis-full">
                                        <h3 className="text-base font-semibold text-slate-900 break-words">{nameOf(r)}</h3>
                                        <p className="text-sm text-slate-600 mt-0.5">{r.description}</p>
                                        <details className="mt-1">
                                            <summary className="cursor-pointer text-sm text-blue-700 py-1">Show the rule</summary>
                                            <pre className="mt-1 p-3 rounded-lg bg-slate-900 text-[#F1F5F9] text-xs overflow-x-auto">{r.raw}</pre>
                                            <button type="button" onClick={() => saveFile(`${nameOf(r).replace(/\W+/g, '_')}.${kind === 'sigma' ? 'yml' : 'yar'}`, r.raw, 'text/plain')} className="btn-outline mt-2">Download file</button>
                                        </details>
                                    </div>
                                    <span className="text-sm text-slate-600 md:w-20 md:pt-3">{techniqueOf(r)}</span>
                                    <CopyButton label="Copy rule" about={nameOf(r)} getText={() => r.raw} />
                                </li>
                            ))}
                        </ul>
                    )}
        </section>
    );
}
