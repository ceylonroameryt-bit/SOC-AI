import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, ExternalLink, LayoutGrid, Search } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import ReportDetailPanel, { type IntelligenceRecord } from '../components/workspace/ReportDetailPanel';
import SavedNewsView from '../components/workspace/SavedNewsView';
import StoryArt from '../components/workspace/StoryArt';
import SeverityBadge from '../components/workspace/SeverityBadge';
import VictimList from '../components/workspace/VictimList';
import { CATEGORY_DEFINITIONS } from '../types/categories';
import { plainText as plain } from '../utils/summary';
import { SEVERITY_COLORS, normalizeSeverity } from '../types/intelligence';

const LIMIT = 2000; // enough to cover a full week, which the front page counts link to
const PAGE = 40;
const DAY = 24 * 60 * 60 * 1000;
const PERIODS: Record<string, number> = { '24h': 1, '7d': 7, '30d': 30 };
const STORAGE_KEY_SAVED = 'no_entry_saved_reports';
const STORAGE_KEY_SAVED_STORE = 'no_entry_saved_articles_store';

const SECTIONS = [
    { key: 'news', label: 'News', note: 'Stories from security news sites and blogs.' },
    { key: 'advisories', label: 'Advisories', note: 'Warnings and fixes from vendors and government agencies.' },
    { key: 'victims', label: 'Ransomware victims', note: 'Organisations named on ransomware gang sites. These are claims by the gangs, not confirmed.' },
    { key: 'research', label: 'Research', note: 'Technical blogs, new security tools, exploit code and academic papers.' },
    { key: 'saved', label: 'Saved', note: 'Articles you saved on this device.' },
];
const OTHER = 'general-security-news';
// Order on the page: incidents and threats first, background news last.
const TOPICS = ['vuln-disclosure', 'breaches-data-exposure', 'ransomware-extortion', 'malware', 'phishing-social-engineering', 'threat-actors-campaigns', 'supply-chain-attacks', 'cloud-identity-attacks', 'ddos-service-disruption', 'ai-security', 'policy-privacy', OTHER]
    .flatMap(id => CATEGORY_DEFINITIONS.filter(c => c.id === id));
const topicOf = (r: IntelligenceRecord) => TOPICS.some(t => t.id === r.intelCategory) ? r.intelCategory : OTHER;

const idOf = (r: IntelligenceRecord) => r.link || r.title;
const when = (d: string, withDay = true) => d ? new Date(d).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', ...(withDay && { day: 'numeric', month: 'short' }) }) : 'No date';
type Rated = IntelligenceRecord & { urgency?: number };
// Urgency comes from the server (used in attacks, severity, score); each day of age takes half a point off.
const rankOf = (r: Rated) => (r.urgency || 0) + (Date.parse(r.pubDate) || 0) / (2 * DAY);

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
    const lead = section.key === 'news' && !topic && rated.length > 0 ? rated.reduce((a, b) => (rankOf(b) > rankOf(a) ? b : a)) : null;
    const groups = [...current.reduce((m, r) => r.victim ? m.set(r.victim.group, (m.get(r.victim.group) || 0) + 1) : m, new Map<string, number>())]
        .sort((a, b) => b[1] - a[1]);
    const selected = selectedId ? (records || []).find(r => idOf(r) === selectedId) ?? saved[selectedId] : null;

    // One link per site: the same story from other publishers.
    const others = selected?.story
        ? (records || []).filter((r, i, all) => r.story === selected.story && r.source !== selected.source && all.findIndex(x => x.story === r.story && x.source === r.source) === i)
        : [];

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

    const filtered = Boolean(query || time !== 'all' || severity || topic || group);

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <PageHeader title="News" note={section.note}>
                {section.key !== 'saved' && (
                    <>
                        <label className="relative flex-1 max-sm:basis-full sm:w-64">
                            <span className="sr-only">Filter these stories</span>
                            <Search aria-hidden="true" className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input type="search" value={query} onChange={e => update({ q: e.target.value }, true)} placeholder="Filter these stories" className="field w-full pl-9" />
                        </label>
                        <select aria-label="Period" value={time} onChange={e => update({ time: e.target.value === 'all' ? '' : e.target.value, range: '' })} className="field max-sm:flex-1">
                            <option value="all">Any date</option>
                            <option value="24h">Last 24 hours</option>
                            <option value="7d">Last 7 days</option>
                            <option value="30d">Last 30 days</option>
                        </select>
                        {section.key === 'victims' ? (
                            <select aria-label="Ransomware gang" value={group} onChange={e => update({ group: e.target.value })} className="field">
                                <option value="">All gangs</option>
                                {groups.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
                            </select>
                        ) : (
                            <select aria-label="Severity" value={severity} onChange={e => update({ severity: e.target.value })} className="field max-sm:flex-1">
                                <option value="">Any severity</option>
                                {['Critical', 'High', 'Medium', 'Low'].map(s => <option key={s}>{s}</option>)}
                            </select>
                        )}
                        {filtered && (
                            <button type="button" onClick={() => update({ q: '', time: '', range: '', severity: '', category: '', group: '' })} className="min-h-11 px-2 text-sm font-medium text-blue-700 underline">Clear filters</button>
                        )}
                    </>
                )}
            </PageHeader>

            <div role="group" aria-label="Choose a section" className="flex gap-6 overflow-x-auto border-b border-sky-200">
                {SECTIONS.map(s => (
                    <button key={s.key} type="button" aria-pressed={s.key === section.key}
                        onClick={() => update({ view: s.key === 'news' ? '' : s.key, severity: '', category: '', group: '' })}
                        className={`min-h-11 flex-shrink-0 whitespace-nowrap text-sm font-semibold border-b-[3px] ${s.key === section.key ? 'text-blue-800 border-blue-700' : 'text-slate-700 border-transparent hover:text-blue-800'}`}>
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
                    {lead && <LeadStory record={lead} isSaved={Boolean(saved[idOf(lead)])} onSave={() => toggleSave(lead)} onOpen={() => update({ selected: idOf(lead) })} />}
                    <div className={section.key === 'news' && records ? 'grid lg:grid-cols-[13.5rem_minmax(0,1fr)] gap-6 items-start' : ''}>
                    {section.key === 'news' && records && (
                        <div role="group" aria-label="Choose a category" className="flex lg:flex-col gap-2 lg:gap-0.5 overflow-x-auto max-lg:p-1 max-lg:-m-1 lg:p-2 lg:bg-white lg:border lg:border-sky-200 lg:rounded-2xl lg:sticky lg:top-4">
                            {[{ id: '', displayName: 'All categories', icon: LayoutGrid, items: rated }, ...byTopic].map(({ id, displayName, icon: Icon, items }) => (
                                <button key={id} type="button" aria-pressed={id === topic} onClick={() => update({ category: id })}
                                    className={`min-h-11 lg:min-h-9 px-3 lg:px-2.5 flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-lg text-sm max-lg:border ${id === topic ? 'bg-blue-700 border-blue-700 text-white font-semibold' : 'max-lg:bg-white border-sky-200 text-slate-900 hover:bg-sky-50'}`}>
                                    <Icon className={`w-4 h-4 max-lg:hidden ${id === topic ? '' : 'text-blue-700'}`} aria-hidden="true" />
                                    {displayName} <span className={`lg:ml-auto font-normal ${id === topic ? 'text-white' : 'text-slate-600'}`}>{items.length}</span>
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="space-y-8 min-w-0">
                    {failed && !records ? (
                        <p role="alert" className="bg-white border border-sky-100 rounded-2xl p-8 text-sm text-slate-700">The news could not be loaded. Reload the page in a minute to try again.</p>
                    ) : !records ? (
                        <p role="status" className="p-8 text-center text-sm text-slate-600">Loading news…</p>
                    ) : list.length === 0 ? (
                        <p role="status" className="bg-white border border-sky-100 rounded-2xl p-8 text-center text-sm text-slate-700">Nothing here matches your filters.</p>
                    ) : section.key === 'news' && !topic ? (
                        byTopic.map(t => ({ ...t, rest: t.items.filter((r: Rated) => r !== lead && !r.isRepeat) })).filter(t => t.rest.length > 0).map(({ id, displayName, items, rest }, n) => {
                            const wide = n % 3 === 2 || rest.length === 1;
                            return (
                                <section key={id} aria-label={displayName}>
                                    <div className="flex items-center justify-between gap-3 mb-1">
                                        <h2 className="text-xl font-semibold text-slate-900">{displayName}</h2>
                                        <button type="button" onClick={() => { update({ category: id }); document.getElementById('main-content')?.scrollTo(0, 0); }} aria-label={`See all ${items.length} in ${displayName}`} className="min-h-11 text-sm font-semibold text-blue-700 hover:underline">See all {items.length}</button>
                                    </div>
                                    <ul className={wide ? '' : 'grid sm:grid-cols-2 gap-4'}>
                                        {rest.slice(0, wide ? 1 : 2).map((r, i) => (
                                            <PictureStory key={idOf(r)} record={r} category={id} second={i === 1} wide={wide} isSaved={Boolean(saved[idOf(r)])} onSave={() => toggleSave(r)} onOpen={() => update({ selected: idOf(r) })} />
                                        ))}
                                    </ul>
                                </section>
                            );
                        })
                    ) : (
                        <>
                            {byDay(list.slice(0, shown)).map(([label, items]) => (
                                <section key={label} aria-label={label}>
                                    <h2 className="text-base font-semibold text-slate-900 pb-2">{label}</h2>
                                    {section.key === 'victims' ? (
                                        <div className="bg-white border border-sky-100 rounded-2xl px-5 py-2"><VictimList items={items} /></div>
                                    ) : (
                                        <ul className="grid md:grid-cols-2 gap-4">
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
                                    <button type="button" onClick={() => setShown(shown + PAGE)} className="btn-outline">Show more</button>
                                )}
                            </div>
                        </>
                    )}
                    </div>
                    </div>
                </>
            )}

            {selected && (
                <div className="fixed inset-0 !mt-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Article details">
                    <div className="fixed inset-0 bg-slate-900/50" onClick={close} aria-hidden="true" />
                    <div className="relative w-full max-w-xl bg-white h-full shadow-md z-10 flex flex-col border-l border-sky-100">
                        <ReportDetailPanel key={idOf(selected)} record={selected} others={others} isSaved={Boolean(saved[idOf(selected)])} onSave={() => toggleSave(selected)} onClose={close} />
                    </div>
                </div>
            )}
        </div>
    );
};

type StoryProps = { record: IntelligenceRecord; isSaved: boolean; onSave: () => void; onOpen: () => void };

const SaveButton = ({ record, isSaved, onSave }: Omit<StoryProps, 'onOpen'>) => (
    <button type="button" onClick={onSave} aria-pressed={isSaved} aria-label={`Save: ${record.title}`} title={isSaved ? 'Saved' : 'Save'} className="w-11 h-11 -mr-2 flex flex-shrink-0 items-center justify-center rounded-lg text-blue-700 hover:bg-sky-50">
        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
    </button>
);

/** The most urgent recent story, across the top of the page. */
const LeadStory = ({ record: r, isSaved, onSave, onOpen }: StoryProps) => (
    <section aria-label="Top story" className="bg-blue-900 rounded-2xl overflow-hidden grid md:grid-cols-[53fr_47fr]">
        <div className="p-5 lg:p-8 flex flex-col items-start gap-3 min-w-0">
            <SeverityBadge severity={r.severity} />
            <h2 className="text-2xl lg:text-3xl font-bold leading-tight !text-white break-words">{r.title}</h2>
            {plain(r.contentSnippet) && <p className="text-base text-blue-50 line-clamp-3 break-words">{plain(r.contentSnippet)}</p>}
            <p className="text-sm text-blue-100">{r.source}, {when(r.pubDate)}</p>
            <div className="flex flex-wrap gap-2 mt-2">
                <button type="button" onClick={onOpen} className="min-h-11 px-4 rounded-lg bg-[#fff] text-[#1E3A8A] text-sm font-semibold hover:bg-blue-100">Read the story</button>
                <button type="button" onClick={onSave} aria-pressed={isSaved} className="min-h-11 px-4 rounded-lg border border-blue-300 text-white text-sm font-semibold hover:bg-blue-800">{isSaved ? 'Saved' : 'Save for later'}</button>
            </div>
        </div>
        <StoryArt category={topicOf(r) || OTHER} title={r.title} className="max-md:hidden" />
    </section>
);

const PictureStory = ({ record: r, category, second, wide, isSaved, onSave, onOpen }: StoryProps & { category: string; second: boolean; wide: boolean }) => (
    <li className={`panel overflow-hidden flex flex-col min-w-0 ${wide ? 'sm:flex-row' : ''}`}>
        <StoryArt category={category} title={r.title} second={second} className={wide ? 'h-32 sm:h-auto sm:w-2/5 flex-shrink-0' : 'h-32'} />
        <div className="p-4 flex flex-col flex-1 min-w-0">
            <h3><button type="button" onClick={onOpen} className="text-left text-base font-semibold text-slate-900 hover:underline leading-snug break-words">{r.title}</button></h3>
            <p className="text-sm text-slate-600 mt-1.5 line-clamp-2 break-words">{plain(r.contentSnippet) || 'No summary from this source. Open the story to read it.'}</p>
            <div className="flex items-center gap-3 mt-auto pt-2">
                <SeverityBadge severity={r.severity} />
                <p className="flex-1 min-w-0 text-xs text-slate-600">{r.source}<br />{when(r.pubDate)}</p>
                <SaveButton record={r} isSaved={isSaved} onSave={onSave} />
            </div>
        </div>
    </li>
);

/** Compact card for long lists, with the severity colour on its edge. */
const Story = ({ record: r, isSaved, onSave, onOpen }: StoryProps) => {
    return (
        <li className="bg-white border border-sky-100 rounded-xl p-4 pl-5 flex flex-col min-w-0" style={{ boxShadow: `inset 5px 0 0 ${SEVERITY_COLORS[normalizeSeverity(r.severity)]}` }}>
            <div className="flex items-start justify-between gap-3">
                <button type="button" onClick={onOpen} className="min-w-0 text-left text-base font-semibold text-slate-900 hover:text-blue-700 leading-snug break-words">{r.title}</button>
                <SeverityBadge severity={r.severity} />
            </div>
            {r.contentSnippet && <p className="text-sm text-slate-600 mt-2 line-clamp-3 break-words">{plain(r.contentSnippet)}</p>}
            <div className="flex items-center justify-between gap-3 mt-auto pt-2 -mb-2">
                <p className="text-xs text-slate-600 min-w-0">{r.source}{r.pubDate && `, ${when(r.pubDate, false)}`}</p>
                <div className="flex flex-shrink-0">
                    <a href={r.link} target="_blank" rel="noopener noreferrer" aria-label={`Open article: ${r.title}`} title="Open article" className="w-11 h-11 flex items-center justify-center rounded-lg text-blue-700 hover:bg-sky-50">
                        <ExternalLink className="w-4 h-4" />
                    </a>
                    <SaveButton record={r} isSaved={isSaved} onSave={onSave} />
                </div>
            </div>
        </li>
    );
};

export default IntelligenceWorkspace;
