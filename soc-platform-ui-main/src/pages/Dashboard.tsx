import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarClock, ChevronDown, Crosshair, ListChecks, Newspaper, Skull } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import CopyButton from '../components/ui/CopyButton';
import ReportButton from '../components/ui/ReportButton';
import Impact, { impactLines, type ImpactFacts } from '../components/workspace/Impact';
import SeverityBadge from '../components/workspace/SeverityBadge';
import type { VictimItem } from '../components/workspace/VictimList';
import { CATEGORY_DEFINITIONS } from '../types/categories';
import { SEVERITY_COLORS } from '../types/intelligence';
import { shortSummary } from '../utils/summary';

type Story = {
    title: string; link: string; pubDate: string; contentSnippet?: string; severity: string; sources: string[]; cves: string[];
    exploited: boolean; fix: 'available' | 'pending' | null; score: number | null; impact?: ImpactFacts | null;
    kevId?: string; kevDateAdded?: string; kevAction?: string; kevDueDate?: string;
};
type Tactic = { id: string; name: string; count: number };
type Day = { date: string; critical: number; high: number; medium: number; low: number };
type Today = {
    articles24h: number; articlesDayBefore: number; serious24h: number; underAttack: number; claims24h: number;
    urgent: Story[];
    tactics: Tactic[];
    days: Day[];
    topics: { id: string; count: number; serious: number }[];
    reportedFlaws: { id: string; title: string; exploited: boolean; count: number }[];
    due: { ids: string[]; vendor: string; product: string; dueDate: string; ransomware: boolean }[];
    dueTotal: number; dueToday: number;
    victims: VictimItem[];
    gangs: { name: string; count: number }[];
    gangTotal: number; claimTotal: number; claimsSince: string | null;
};
type Feeds = { enabled: number; healthy: number; checkedAt: string | null };

const DONE_KEY = 'tacticlens_done_stories';
const REFRESH = 5 * 60 * 1000;
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const shortDay = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const sentence = (name: string) => name[0] + name.slice(1).toLowerCase();
const listOf = (names: string[]) => names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** One line on why the story is here, using only recorded facts. */
const reason = (s: Story) => {
    if (s.kevId && s.kevDateAdded) return `${s.kevId} was added to the CISA exploited list on ${day(s.kevDateAdded)}`;
    if (s.exploited) return s.fix === 'pending' ? 'Reported as used in attacks, and the fix is not out yet' : 'Reported as used in attacks';
    if (s.score) return `Given a score of ${s.score} out of 10`;
    return `${s.sources[0]}, ${day(s.pubDate)}`;
};
const action = (s: Story) =>
    s.kevAction ? `CISA on ${s.kevId}: ${s.kevAction}`
        : s.fix === 'available' ? 'The story mentions a fix. Check whether you use the product, then install the update from the vendor.'
            : s.fix === 'pending' ? 'The story says a fix is not out yet. Read it for ways to reduce the risk until then.'
                : null;
const ticket = (s: Story) => [
    s.title,
    `Severity: ${s.severity}`,
    reason(s),
    ...(s.impact ? impactLines(s.impact).map(([label, value]) => `${label}: ${value}`) : []),
    s.cves.length > 0 && `CVEs: ${s.cves.join(', ')}`,
    action(s) && `What to do: ${action(s)}`,
    s.kevDueDate && `CISA deadline for US agencies: ${day(s.kevDueDate)}`,
    `Reported by ${listOf(s.sources)}`,
    s.link,
].filter(Boolean).join('\n');

const TacticStrip = ({ tactics, selected, onSelect }: { tactics: Tactic[]; selected: string; onSelect: (id: string) => void }) => {
    const max = Math.max(1, ...tactics.map(t => t.count));
    const lead = tactics.reduce((a, b) => (b.count > a.count ? b : a));
    return (
        <section aria-label="Where the news sits in an attack">
            <div className="hidden lg:flex items-baseline justify-between gap-4 mb-3">
                <h2 className="text-base font-semibold text-slate-900">Where the news sits in an attack</h2>
                <p className="text-sm text-slate-600">Article mentions per ATT&amp;CK tactic. Log scale. Pick one to see its stories.</p>
            </div>
            <div className="bg-blue-900 rounded-2xl p-4 lg:px-5">
                <div className="flex items-end gap-1.5 lg:gap-2 2xl:gap-3">
                    {tactics.map(t => (
                        <button key={t.id} type="button" aria-pressed={selected === t.id} aria-label={`${sentence(t.name)}, ${t.count.toLocaleString()} mentions`} onClick={() => onSelect(selected === t.id ? '' : t.id)}
                            className="group flex-1 min-w-0 text-left rounded-md">
                            <span className="flex flex-col justify-end h-24">
                                <span className="hidden lg:block text-sm font-bold text-white mb-1">{t.count.toLocaleString()}</span>
                                <span className={`block rounded-t-sm ${selected === t.id || (!selected && t === lead) ? 'bg-[#fff]' : 'bg-blue-400 group-hover:bg-blue-300'}`}
                                    style={{ height: `${Math.max(4, (Math.log1p(t.count) / Math.log1p(max)) * 68)}%` }} />
                            </span>
                            <span className="hidden lg:block h-9 mt-2 text-[11px] tracking-tight leading-tight font-medium text-blue-50 break-words">{t.name === 'Reconnaissance' ? 'Recon' : sentence(t.name).replace('development', 'develop\u00adment')}</span>
                        </button>
                    ))}
                </div>
                <div className="lg:hidden mt-3 text-white">
                    <h2 className="font-semibold !text-white">{selected ? sentence(tactics.find(t => t.id === selected)!.name) : `${sentence(lead.name)} leads the news`}</h2>
                    <p className="text-sm text-blue-100">{(selected ? tactics.find(t => t.id === selected)! : lead).count.toLocaleString()} mentions, log scale. Tap a bar to see its stories.</p>
                </div>
            </div>
        </section>
    );
};

const Tile = ({ icon: Icon, value, label, note, to, strong }: { icon: ComponentType<{ className?: string }>; value: number; label: string; note: string; to: string; strong?: boolean }) => {
    const body = (
        <>
            <span className="flex items-center justify-between gap-2">
                <span className={`text-3xl font-bold tracking-tight ${strong ? 'text-white' : 'text-slate-900'}`}>{value.toLocaleString()}</span>
                <Icon className={`w-5 h-5 flex-shrink-0 ${strong ? 'text-blue-200' : 'tile-icon'}`} aria-hidden="true" />
            </span>
            <span className={`block text-sm font-semibold mt-1 ${strong ? 'text-white' : 'text-slate-900'}`}>{label}</span>
            <span className={`block text-xs mt-0.5 ${strong ? 'text-blue-100' : 'text-slate-600'}`}>{note}</span>
        </>
    );
    const look = `block h-full rounded-2xl p-4 ${strong ? 'bg-blue-900 hover:bg-blue-800' : 'bg-white border border-sky-200 hover:border-blue-400'}`;
    return <li className="min-w-0">{to.startsWith('#') ? <a href={to} className={look}>{body}</a> : <Link to={to} className={look}>{body}</Link>}</li>;
};

const Panel = ({ title, note, children, className = '' }: { title: string; note?: string; children: ReactNode; className?: string }) => (
    <section aria-label={title} className={`panel p-5 min-w-0 flex flex-col ${className}`}>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {note && <p className="text-sm text-slate-600 mt-0.5">{note}</p>}
        <div className="mt-4 flex-1 flex flex-col">{children}</div>
    </section>
);

/** Ranked rows with a bar for size. The number is always printed, so nothing depends on the bar alone. */
const Bars = ({ rows }: { rows: { key: string; label: ReactNode; detail?: string; count: number; to: string }[] }) => {
    const max = Math.max(1, ...rows.map(r => r.count));
    return (
        <ol className="flex-1 flex flex-col justify-between gap-1">
            {rows.map(r => (
                <li key={r.key}>
                    <Link to={r.to} className="block rounded-lg -mx-2 px-2 py-1.5 hover:bg-sky-50">
                        <span className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="font-medium text-slate-900 min-w-0 truncate">{r.label}</span>
                            <span className="flex-shrink-0 text-slate-600">{r.detail && <span className="text-xs mr-2">{r.detail}</span>}<span className="font-semibold text-slate-900 tabular-nums">{r.count.toLocaleString()}</span></span>
                        </span>
                        <span className="block h-1.5 mt-1.5 rounded-full bar-track" aria-hidden="true"><span className="block h-full rounded-full bg-[#2563EB]" style={{ width: `${(r.count / max) * 100}%` }} /></span>
                    </Link>
                </li>
            ))}
        </ol>
    );
};

const LEVELS = [['critical', 'Critical'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low and other']] as const;
const LEVEL_COLOR = { critical: SEVERITY_COLORS.Critical, high: SEVERITY_COLORS.High, medium: SEVERITY_COLORS.Medium, low: '#93C5FD' };

const DaysChart = ({ days }: { days: Day[] }) => {
    const max = Math.max(1, ...days.map(d => d.critical + d.high + d.medium + d.low));
    const step = [1, 5, 10, 20, 25, 50, 100, 200, 250, 500].find(s => max / s <= 4) ?? 1000;
    const ticks = Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
    return (
    <>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-xs text-slate-700">
            {LEVELS.map(([key, label]) => <li key={key} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: LEVEL_COLOR[key] }} aria-hidden="true" />{label}</li>)}
        </ul>
        <div className="flex-1 min-h-[230px] text-slate-600" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%" minHeight={230}>
                <BarChart data={days} margin={{ left: 0, right: 0, top: 4, bottom: 0 }} barCategoryGap="22%" accessibilityLayer={false}>
                    <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
                    <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 12, fill: 'currentColor' }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis width={34} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tick={{ fontSize: 12, fill: 'currentColor' }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: '#60A5FA', fillOpacity: 0.15 }} labelFormatter={d => shortDay(String(d))} contentStyle={{ background: '#fff', borderRadius: 8, border: '1px solid #BAE6FD', fontSize: 12, color: '#0F172A' }} itemStyle={{ color: '#0F172A' }} />
                    {LEVELS.map(([key, label]) => <Bar key={key} dataKey={key} name={label} stackId="a" fill={LEVEL_COLOR[key]} className="chart-segment" isAnimationActive={false} />)}
                </BarChart>
            </ResponsiveContainer>
        </div>
        <table className="sr-only">
            <caption>Articles per day by severity</caption>
            <thead><tr><th>Date</th>{LEVELS.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
            <tbody>{days.map(d => <tr key={d.date}><td>{shortDay(d.date)}</td>{LEVELS.map(([key]) => <td key={key}>{d[key]}</td>)}</tr>)}</tbody>
        </table>
    </>
    );
};

const dueLabel = (d: string) => {
    const days = Math.round((Date.parse(d) - Date.parse(new Date().toISOString().slice(0, 10))) / 86400000);
    return days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : shortDay(d);
};

const StoryRow = ({ story: s, open, onDone }: { story: Story; open: boolean; onDone: () => void }) => {
    const todo = action(s);
    const summary = shortSummary(s.title, s.contentSnippet, 400);
    return (
        <li>
            <details open={open} className="group">
                <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex flex-wrap sm:flex-nowrap gap-x-4 gap-y-2 p-4 hover:bg-sky-50 rounded-xl">
                    <span className="sm:w-20 flex-shrink-0 max-sm:basis-full"><SeverityBadge severity={s.severity} /></span>
                    <span className="flex-1 min-w-0">
                        <span className="block text-base font-semibold text-slate-900 leading-snug break-words">{s.title}</span>
                        <span className="block text-sm text-slate-600 mt-1">{reason(s)}</span>
                        {s.impact && <span className="block mt-2"><Impact impact={s.impact} /></span>}
                    </span>
                    <ChevronDown className="w-5 h-5 text-slate-600 flex-shrink-0 group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="px-4 pb-5 sm:pl-[7rem] space-y-3">
                    {todo && (
                        <div className="bg-blue-50 rounded-lg p-3">
                            <p className="text-sm font-semibold text-blue-900">What to do</p>
                            <p className="text-sm text-slate-900 mt-1 break-words">{todo}</p>
                        </div>
                    )}
                    {summary && <p className="text-sm text-slate-700 line-clamp-4 break-words">{summary}</p>}
                    <p className="text-sm text-slate-600">
                        {s.cves.length > 0 && <span className="block">{s.cves.map((c, i) => <span key={c}>{i > 0 && ', '}<Link to={`/investigate?ioc=${c}`} className="text-blue-700 underline">{c}</Link></span>)}</span>}
                        Reported by {listOf(s.sources)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={onDone} className="btn-primary">Mark as done</button>
                        <CopyButton label="Copy for ticket" getText={() => ticket(s)} />
                        <a href={s.link} target="_blank" rel="noopener noreferrer" className="btn-outline">Read the story</a>
                    </div>
                </div>
            </details>
        </li>
    );
};

const Dashboard = () => {
    const [tactic, setTactic] = useState('');
    const [data, setData] = useState<Today | null>(null);
    const [error, setError] = useState(false);
    const [feeds, setFeeds] = useState<Feeds | null>(null);
    const [done, setDone] = useState<string[]>(() => {
        try { return JSON.parse(localStorage.getItem(DONE_KEY) || '[]'); } catch { return []; }
    });

    const load = useCallback((signal: AbortSignal) => {
        fetch(`${API_BASE}/api/dashboard/today${tactic ? `?tactic=${tactic}` : ''}`, { signal })
            .then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
            .then(d => { setData(d); setError(false); })
            .catch(e => { if (e.name !== 'AbortError') setError(true); });
        fetch(`${API_BASE}/api/dashboard/snapshot`, { signal })
            .then(res => (res.ok ? res.json() : null))
            .then(s => { if (s?.sources) setFeeds({ enabled: s.sources.enabled, healthy: s.sources.healthy, checkedAt: s.lastSuccessfulIngestion }); })
            .catch(() => {});
    }, [tactic]);
    useEffect(() => {
        const ctrl = new AbortController();
        load(ctrl.signal);
        const timer = setInterval(() => load(ctrl.signal), REFRESH);
        return () => { clearInterval(timer); ctrl.abort(); };
    }, [load]);

    const saveDone = (next: string[]) => {
        setDone(next);
        try { localStorage.setItem(DONE_KEY, JSON.stringify(next.slice(-500))); } catch (err) { console.error('Could not save on this device:', err); }
    };

    const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    if (!data) return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-5">
            <PageHeader title={today} />
            {error ? <p role="alert" className="panel p-8 text-sm text-slate-700">Today’s stories could not be loaded. Reload the page in a minute to try again.</p>
                : <p role="status" className="panel p-8 text-sm text-slate-600">Collecting today’s stories…</p>}
        </div>
    );

    const open = data.urgent.filter(s => !done.includes(s.link));
    const finished = data.urgent.filter(s => done.includes(s.link));
    const tacticName = tactic && sentence(data.tactics.find(t => t.id === tactic)!.name);
    const topics = data.topics.map(t => ({ ...t, label: CATEGORY_DEFINITIONS.find(c => c.id === t.id)?.displayName ?? 'Other' }))
        .sort((a, b) => Number(a.id === 'general-security-news') - Number(b.id === 'general-security-news') || b.count - a.count);
    const shownTopics = [...topics.slice(0, 6), ...topics.slice(6).filter(t => t.id === 'general-security-news')];
    const failing = feeds ? feeds.enabled - feeds.healthy : 0;

    return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
            <PageHeader title={today} note={tactic ? `Showing stories about ${tacticName}.`
                : <>{open.length === 0 ? 'Nothing left to decide.' : `${open.length} ${open.length === 1 ? 'story needs' : 'stories need'} a decision.`} Collected from {feeds ? `${feeds.healthy} working feeds` : 'public security feeds'}.</>}>
                <ReportButton label="Download daily report" className="max-lg:hidden" />
            </PageHeader>

            <ul aria-label="At a glance" className="grid grid-cols-2 lg:grid-cols-5 gap-3 max-lg:[&>:first-child]:col-span-2">
                <Tile strong icon={ListChecks} value={open.length} label={tactic ? `About ${tacticName}` : 'Stories to act on'} note="Most urgent of the last 7 days" to="#act" />
                <Tile icon={Crosshair} value={data.underAttack} label="Flaws under attack" note="Reported in the last 30 days" to="/vulnerabilities?filter=attack" />
                <Tile icon={CalendarClock} value={data.dueTotal} label="CISA fix-by dates" note={`Next 14 days, ${data.dueToday} due today`} to="#due" />
                <Tile icon={Skull} value={data.claims24h} label="Ransomware claims" note="Last 24 hours, not confirmed" to="/intelligence?view=victims&time=24h" />
                <Tile icon={Newspaper} value={data.articles24h} label="New articles" note={`Last 24 hours, ${data.articlesDayBefore.toLocaleString()} the day before. ${data.serious24h} critical or high`} to="/intelligence?time=24h" />
            </ul>

            <div className="grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6">
                <Panel title="Articles per day" note="Last two weeks, by severity. Today is still filling up."><DaysChart days={data.days} /></Panel>
                <Panel title="What the news is about" note="News stories in the last 7 days">
                    <Bars rows={shownTopics.map(t => ({ key: t.id, label: t.label, detail: t.serious > 0 ? `${t.serious} critical or high` : undefined, count: t.count, to: `/intelligence?category=${t.id}&time=7d` }))} />
                </Panel>
            </div>

            <TacticStrip tactics={data.tactics} selected={tactic} onSelect={setTactic} />

            <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-6 items-start">
                <section id="act" aria-label={tactic ? `Stories about ${tacticName}` : 'Act on these first'} className="scroll-mt-4">
                    <div className="flex items-center justify-between gap-3 mb-3">
                        <h2 className="text-xl font-semibold text-slate-900">{tactic ? `Stories about ${tacticName}` : 'Act on these first'}</h2>
                        {tactic && <button type="button" onClick={() => setTactic('')} className="btn-outline">Show all</button>}
                    </div>
                    {open.length === 0
                        ? <p className="panel p-6 text-sm text-slate-700">{finished.length > 0 ? 'You have dealt with every story here.' : 'No stories from the last 7 days match.'}</p>
                        : <ul key={tactic} className="panel divide-y divide-sky-100">{open.map((s, i) => <StoryRow key={s.link} story={s} open={i === 0} onDone={() => saveDone([...done, s.link])} />)}</ul>}
                    {finished.length > 0 && (
                        <p className="text-sm text-slate-600 mt-2">
                            {finished.length} marked as done on this device. <button type="button" onClick={() => saveDone(done.filter(l => !finished.some(s => s.link === l)))} className="min-h-11 text-blue-700 underline">Bring back</button>
                        </p>
                    )}
                </section>

                <div className="space-y-6">
                    <div id="due" className="scroll-mt-4">
                        <Panel title="Fix by these dates" note="CISA’s deadlines for US agencies. A good target for everyone.">
                            {data.due.length === 0 ? <p className="text-sm text-slate-700">No deadlines in the next 14 days.</p> : (
                                <ul className="divide-y divide-sky-100 -my-2.5">
                                    {data.due.map(d => (
                                        <li key={d.ids[0]}>
                                            <Link to={`/investigate?ioc=${d.ids.join('%20')}`} className="flex justify-between gap-3 py-2.5 text-sm group">
                                                <span className="min-w-0">
                                                    <span className="block font-semibold text-slate-900 group-hover:underline break-words">{d.vendor} {d.product}</span>
                                                    <span className="block text-xs text-slate-600 mt-0.5">{d.ids.length > 2 ? `${d.ids.length} flaws` : d.ids.join(', ')}{d.ransomware && ', used by ransomware'}</span>
                                                </span>
                                                <span className="flex-shrink-0 font-semibold text-slate-900">{dueLabel(d.dueDate)}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <Link to="/updates" className="inline-flex items-center min-h-11 mt-3 -mb-2 text-sm font-medium text-blue-700 underline">See all patches</Link>
                        </Panel>
                    </div>

                    <Panel title="Newest ransomware claims" note="Named by the gangs, not confirmed.">
                        <ul className="divide-y divide-sky-100 -my-2.5">
                            {data.victims.map(v => (
                                <li key={v.link}>
                                    <a href={v.link} target="_blank" rel="noopener noreferrer" className="flex justify-between gap-3 py-2.5 text-sm hover:underline">
                                        <span className="font-semibold text-slate-900 min-w-0 break-words">{v.victim?.name ?? v.title}</span>
                                        {v.victim && <span className="text-slate-600 flex-shrink-0">{v.victim.group}</span>}
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <Link to="/intelligence?view=victims" className="inline-flex items-center min-h-11 mt-3 -mb-2 text-sm font-medium text-blue-700 underline">See all claims</Link>
                    </Panel>

                    {feeds?.checkedAt && (
                        <section aria-label="Feeds" className="bg-blue-100 rounded-2xl p-4">
                            <h2 className="text-base font-semibold !text-slate-900">{failing > 0 ? `${failing} of ${feeds.enabled} feeds need attention` : `All ${feeds.enabled} feeds are working`}</h2>
                            <p className="text-sm text-slate-700 mt-1">{failing > 0 && 'Some stories may be missing. '}Last collected at {new Date(feeds.checkedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.</p>
                            <Link to="/sources" className="inline-flex items-center min-h-11 text-sm font-semibold underline text-[#1E3A8A]">Check the feeds</Link>
                        </section>
                    )}
                </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
                {data.reportedFlaws.length > 0 && (
                    <Panel title="Most reported flaws" note="Sites naming each flaw in the last 7 days">
                        <Bars rows={data.reportedFlaws.map(f => ({ key: f.id, label: f.title, detail: f.exploited ? 'Used in attacks' : undefined, count: f.count, to: `/investigate?ioc=${f.id}` }))} />
                    </Panel>
                )}
                {data.gangs.length > 0 && data.claimsSince && (
                    <Panel title="Most active ransomware gangs" note={`Top ${data.gangs.length} of ${data.gangTotal}, from the newest ${data.claimTotal} claims since ${day(data.claimsSince)}`}>
                        <Bars rows={data.gangs.map(g => ({ key: g.name, label: g.name, count: g.count, to: `/intelligence?view=victims&group=${encodeURIComponent(g.name)}` }))} />
                    </Panel>
                )}
            </div>
        </div>
    );
};

export default Dashboard;
