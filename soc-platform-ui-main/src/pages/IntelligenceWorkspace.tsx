import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, ExternalLink, Search } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import ReportDetailPanel, { type IntelligenceRecord } from '../components/workspace/ReportDetailPanel';
import SavedNewsView from '../components/workspace/SavedNewsView';
import SeverityBadge from '../components/workspace/SeverityBadge';
import VictimList from '../components/workspace/VictimList';
import { CATEGORY_DEFINITIONS } from '../types/categories';
import { SEVERITY_COLORS, normalizeSeverity } from '../types/intelligence';

const LIMIT = 1500;
const PAGE = 40;
const DAY = 24 * 60 * 60 * 1000;
const PERIODS: Record<string, number> = { '24h': 1, '7d': 7, '30d': 30 };
const STORAGE_KEY_SAVED = 'no_entry_saved_reports';
const STORAGE_KEY_SAVED_STORE = 'no_entry_saved_articles_store';

const SECTIONS = [
    { key: 'news', label: 'News', note: 'Stories from security news sites and blogs.' },
    { key: 'advisories', label: 'Advisories', note: 'Warnings and fixes from vendors and government agencies.' },
    { key: 'victims', label: 'Ransomware victims', note: 'Organisations named on ransomware gang sites. These are claims by the gangs, not confirmed.' },
    { key: 'research', label: 'Tools and papers', note: 'New security tools, exploit code and academic papers.' },
    { key: 'saved', label: 'Saved', note: 'Articles you saved on this device.' },
];
const PREVIEW = 4;
const OTHER = 'general-security-news';
// Order on the page: incidents and threats first, background news last.
const TOPICS = ['vuln-disclosure', 'breaches-data-exposure', 'ransomware-extortion', 'malware', 'phishing-social-engineering', 'threat-actors-campaigns', 'supply-chain-attacks', 'cloud-identity-attacks', 'ddos-service-disruption', 'ai-security', 'policy-privacy', OTHER]
    .flatMap(id => CATEGORY_DEFINITIONS.filter(c => c.id === id));
const topicOf = (r: IntelligenceRecord) => TOPICS.some(t => t.id === r.intelCategory) ? r.intelCategory : OTHER;

const idOf = (r: IntelligenceRecord) => r.link || r.title;
const plain = (html = '') => html.replace(/<[^>]*>?/gm, '');

const dayLabel = (pubDate: string) => {
    const d = new Date(pubDate);
    if (!pubDate || isNaN(d.getTime())) return 'No date';
    if (d.toDateString() === new Date().toDateString()) return 'Today';
    if (d.toDateString() === new Date(Date.now() - DAY).toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

const byDay = (records: IntelligenceRecord[]) => {
    const groups = new Map<string, IntelligenceRecord[]>();
    for (const r of records) {
        const label = dayLabel(r.pubDate);
        groups.set(label, [...(groups.get(label) || []), r]);
    }
    return [...groups];
};

export const IntelligenceWorkspace = () => {
    const [params, setParams] = useSearchParams();
    const [records, setRecords] = useState<IntelligenceRecord[] | null>(null);
    const [loadedAt, setLoadedAt] = useState(0);
    const [failed, setFailed] = useState(false);
    const [shown, setShown] = useState(PAGE);
    const [saved, setSaved] = useState<Record<string, IntelligenceRecord>>(() => {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY_SAVED_STORE) || '{}'); } catch { return {}; }
    });

    const section = SECTIONS.find(s => s.key === params.get('view')) ?? SECTIONS[0];
    const time = params.get('time') || params.get('range') || 'all';
    const query = params.get('q') || '';
    const severity = params.get('severity') || '';
    const topic = params.get('category') || '';
    const group = params.get('group') || '';
    const selectedId = params.get('selected');

    const update = useCallback((changes: Record<string, string>, replace = false) => {
        setParams(prev => {
            const next = new URLSearchParams(prev);
            for (const [k, v] of Object.entries(changes)) if (v) next.set(k, v); else next.delete(k);
            return next;
        }, { replace });
        if (!('selected' in changes)) setShown(PAGE);
    }, [setParams]);
    const close = useCallback(() => update({ selected: '' }), [update]);

    const load = useCallback(() => {
        fetch(`${API_BASE}/api/news?limit=${LIMIT}`)
            .then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
            .then((items: IntelligenceRecord[]) => { setRecords(items); setLoadedAt(Date.now()); setFailed(false); })
            .catch(() => setFailed(true));
    }, []);
    useEffect(() => {
        load();
        const timer = setInterval(load, 5 * 60 * 1000);
        return () => clearInterval(timer);
    }, [load]);

    useEffect(() => {
        if (!selectedId) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [selectedId, close]);

    // Search and period apply to every section, so the counts on the tabs show where the matches are.
    const matches = useMemo(() => {
        const since = PERIODS[time] ? loadedAt - PERIODS[time] * DAY : 0;
        const q = query.trim().toLowerCase();
        return (records || []).filter(r =>
            (!since || Date.parse(r.pubDate) >= since) &&
            (!q || `${r.title} ${r.source} ${r.contentSnippet || ''}`.toLowerCase().includes(q)));
    }, [records, loadedAt, time, query]);
    const inSection = (key: string) => matches.filter(r => (r.section ?? 'news') === key);

    const current = inSection(section.key);
    const rated = current.filter(r => section.key === 'victims'
        ? !group || r.victim?.group === group
        : !severity || r.severity === severity);
    const list = section.key === 'news' && topic ? rated.filter(r => topicOf(r) === topic) : rated;
    const byTopic = section.key === 'news' ? TOPICS.map(t => ({ ...t, items: rated.filter(r => topicOf(r) === t.id) })) : [];
    const groups = [...current.reduce((m, r) => r.victim ? m.set(r.victim.group, (m.get(r.victim.group) || 0) + 1) : m, new Map<string, number>())]
        .sort((a, b) => b[1] - a[1]);
    const selected = selectedId ? (records || []).find(r => idOf(r) === selectedId) ?? saved[selectedId] : null;

    const store = (next: Record<string, IntelligenceRecord>) => {
        setSaved(next);
        try {
            localStorage.setItem(STORAGE_KEY_SAVED_STORE, JSON.stringify(next));
            localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(Object.keys(next)));
        } catch (err) { console.error('Could not save on this device:', err); }
    };
    const toggleSave = (r: IntelligenceRecord) => {
        const next = { ...saved };
        if (next[idOf(r)]) delete next[idOf(r)]; else next[idOf(r)] = r;
        store(next);
    };

    const field = 'h-11 border border-slate-300 rounded-lg bg-white text-sm text-slate-900 px-3 max-w-full';
    const filtered = Boolean(query || time !== 'all' || severity || topic || group);

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <PageHeader title="News" note={section.note} />

            <div role="group" aria-label="Choose a section" className="flex flex-wrap gap-2">
                {SECTIONS.map(s => (
                    <button key={s.key} type="button" aria-pressed={s.key === section.key}
                        onClick={() => update({ view: s.key === 'news' ? '' : s.key, severity: '', category: '', group: '' })}
                        className={`min-h-11 px-4 rounded-lg text-sm border ${s.key === section.key ? 'bg-blue-100 text-blue-900 border-blue-200 font-semibold' : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'}`}>
                        {s.label}{' '}
                        <span className="font-normal text-slate-600">{s.key === 'saved' ? Object.keys(saved).length : records ? inSection(s.key).length : ''}</span>
                    </button>
                ))}
            </div>

            {section.key === 'saved' ? (
                <SavedNewsView
                    savedRecordsMap={saved}
                    onRemoveSaved={toggleSave}
                    onClearAllSaved={() => store({})}
                    onSelectRecord={r => update({ selected: idOf(r) })}
                    onSwitchToGlobalNews={() => update({ view: '' })}
                />
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="relative flex-1 min-w-[200px]">
                            <span className="sr-only">Search articles</span>
                            <Search aria-hidden="true" className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input type="search" value={query} onChange={e => update({ q: e.target.value }, true)} placeholder="Search" className={`${field} pl-9 w-full`} />
                        </label>
                        <select aria-label="Period" value={time} onChange={e => update({ time: e.target.value === 'all' ? '' : e.target.value, range: '' })} className={field}>
                            <option value="all">Any date</option>
                            <option value="24h">Last 24 hours</option>
                            <option value="7d">Last 7 days</option>
                            <option value="30d">Last 30 days</option>
                        </select>
                        {section.key === 'victims' ? (
                            <select aria-label="Ransomware gang" value={group} onChange={e => update({ group: e.target.value })} className={field}>
                                <option value="">All gangs</option>
                                {groups.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
                            </select>
                        ) : (
                            <select aria-label="Severity" value={severity} onChange={e => update({ severity: e.target.value })} className={field}>
                                <option value="">Any severity</option>
                                {['Critical', 'High', 'Medium', 'Low'].map(s => <option key={s}>{s}</option>)}
                            </select>
                        )}
                        {filtered && (
                            <button type="button" onClick={() => update({ q: '', time: '', range: '', severity: '', category: '', group: '' })} className="min-h-11 px-3 text-sm font-medium text-blue-700 hover:underline">Clear filters</button>
                        )}
                    </div>

                    {section.key === 'news' && records && (
                        <div role="group" aria-label="Choose a category" className="flex sm:flex-wrap gap-2 overflow-x-auto p-1 -m-1">
                            {[{ id: '', displayName: 'All categories', items: rated }, ...byTopic].map(t => (
                                <button key={t.id} type="button" aria-pressed={t.id === topic} onClick={() => update({ category: t.id })}
                                    className={`min-h-11 px-3 flex-shrink-0 whitespace-nowrap rounded-full text-sm border ${t.id === topic ? 'bg-blue-100 text-blue-900 border-blue-200 font-semibold' : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'}`}>
                                    {t.displayName} <span className="font-normal text-slate-600">{t.items.length}</span>
                                </button>
                            ))}
                        </div>
                    )}

                    {failed && !records ? (
                        <p role="alert" className="bg-white border border-sky-100 rounded-2xl p-8 text-sm text-slate-700">The news could not be loaded. Reload the page in a minute to try again.</p>
                    ) : !records ? (
                        <p role="status" className="p-8 text-center text-sm text-slate-600">Loading news…</p>
                    ) : list.length === 0 ? (
                        <p role="status" className="bg-white border border-sky-100 rounded-2xl p-8 text-center text-sm text-slate-700">Nothing here matches your filters.</p>
                    ) : section.key === 'news' && !topic ? (
                        byTopic.filter(t => t.items.length > 0).map(({ id, displayName, icon: Icon, items }) => (
                            <section key={id} aria-label={displayName}>
                                <div className="flex items-center justify-between gap-3 pb-1">
                                    <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                                        <Icon className="w-4 h-4 text-blue-700" aria-hidden="true" />{displayName}
                                    </h2>
                                    {items.length > PREVIEW && (
                                        <button type="button" onClick={() => { update({ category: id }); document.getElementById('main-content')?.scrollTo(0, 0); }} aria-label={`See all ${items.length} in ${displayName}`} className="min-h-11 text-sm font-medium text-blue-700 hover:underline">See all {items.length}</button>
                                    )}
                                </div>
                                <ul className="grid lg:grid-cols-2 gap-4">
                                    {items.slice(0, PREVIEW).map(r => (
                                        <Story key={idOf(r)} record={r} showDay isSaved={Boolean(saved[idOf(r)])} onSave={() => toggleSave(r)} onOpen={() => update({ selected: idOf(r) })} />
                                    ))}
                                </ul>
                            </section>
                        ))
                    ) : (
                        <>
                            {byDay(list.slice(0, shown)).map(([label, items]) => (
                                <section key={label} aria-label={label}>
                                    <h2 className="text-base font-semibold text-slate-900 pb-2">{label}</h2>
                                    {section.key === 'victims' ? (
                                        <div className="bg-white border border-sky-100 rounded-2xl px-5 py-2"><VictimList items={items} /></div>
                                    ) : (
                                        <ul className="grid lg:grid-cols-2 gap-4">
                                            {items.map(r => (
                                                <Story key={idOf(r)} record={r} isSaved={Boolean(saved[idOf(r)])} onSave={() => toggleSave(r)} onOpen={() => update({ selected: idOf(r) })} />
                                            ))}
                                        </ul>
                                    )}
                                </section>
                            ))}
                            <div className="text-center text-sm text-slate-600 space-y-2">
                                <p>Showing {Math.min(shown, list.length)} of {list.length}{records.length === LIMIT && shown >= list.length ? `, from the newest ${LIMIT.toLocaleString()} articles` : ''}</p>
                                {shown < list.length && (
                                    <button type="button" onClick={() => setShown(shown + PAGE)} className="min-h-11 px-5 rounded-lg border border-sky-200 bg-white text-sm font-medium text-slate-900 hover:bg-sky-50">Show more</button>
                                )}
                            </div>
                        </>
                    )}
                </>
            )}

            {selected && (
                <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Article details">
                    <div className="fixed inset-0 bg-slate-900/50" onClick={close} aria-hidden="true" />
                    <div className="relative w-full max-w-2xl bg-white h-full shadow-md z-10 flex flex-col border-l border-sky-100">
                        <ReportDetailPanel record={selected} onClose={close} />
                    </div>
                </div>
            )}
        </div>
    );
};

const Story = ({ record: r, showDay = false, isSaved, onSave, onOpen }: { record: IntelligenceRecord; showDay?: boolean; isSaved: boolean; onSave: () => void; onOpen: () => void }) => {
    const icon = 'w-11 h-11 flex items-center justify-center rounded-lg text-slate-500 hover:bg-sky-50 hover:text-blue-700';
    return (
        <li className="bg-white border border-sky-100 rounded-xl p-4 pl-5 flex flex-col min-w-0" style={{ boxShadow: `inset 5px 0 0 ${SEVERITY_COLORS[normalizeSeverity(r.severity)]}` }}>
            <div className="flex items-start justify-between gap-3">
                <button type="button" onClick={onOpen} className="min-w-0 text-left text-base font-semibold text-slate-900 hover:text-blue-700 leading-snug break-words">{r.title}</button>
                <SeverityBadge severity={r.severity} />
            </div>
            {r.contentSnippet && <p className="text-sm text-slate-600 mt-2 line-clamp-3 break-words">{plain(r.contentSnippet)}</p>}
            <div className="flex items-center justify-between gap-3 mt-auto pt-2 -mb-2">
                <p className="text-xs text-slate-500 min-w-0">
                    {r.source}{r.pubDate && ` · ${new Date(r.pubDate).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', ...(showDay && { day: 'numeric', month: 'short' }) })}`}
                </p>
                <div className="flex flex-shrink-0 -mr-2">
                    <button type="button" onClick={onSave} aria-pressed={isSaved} aria-label={`Save: ${r.title}`} title={isSaved ? 'Saved' : 'Save'} className={icon}>
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current text-blue-700' : ''}`} />
                    </button>
                    <a href={r.link} target="_blank" rel="noopener noreferrer" aria-label={`Open article: ${r.title}`} title="Open article" className={icon}>
                        <ExternalLink className="w-4 h-4" />
                    </a>
                </div>
            </div>
        </li>
    );
};

export default IntelligenceWorkspace;
