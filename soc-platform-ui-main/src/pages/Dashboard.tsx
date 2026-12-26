import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { ChevronDown } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import CopyButton from '../components/ui/CopyButton';
import ReportButton from '../components/ui/ReportButton';
import SeverityBadge from '../components/workspace/SeverityBadge';
import type { VictimItem } from '../components/workspace/VictimList';

type Story = {
    title: string; link: string; pubDate: string; contentSnippet?: string; severity: string; sources: string[]; cves: string[];
    exploited: boolean; fix: 'available' | 'pending' | null; score: number | null;
    kevId?: string; kevDateAdded?: string; kevAction?: string; kevDueDate?: string;
};
type Tactic = { id: string; name: string; count: number };
type Today = {
    articles24h: number;
    urgent: Story[];
    tactics: Tactic[];
    days: { date: string; critical: number; high: number; medium: number; low: number }[];
    victims: VictimItem[];
    victims7d: number;
    victimsCapped: boolean;
};
type Feeds = { enabled: number; healthy: number; checkedAt: string | null };

const DONE_KEY = 'tacticlens_done_stories';
const REFRESH = 5 * 60 * 1000;
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const shortDay = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const plain = (html = '') => html.replace(/<[^>]*>?/gm, '').trim();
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

const StoryRow = ({ story: s, open, onDone }: { story: Story; open: boolean; onDone: () => void }) => {
    const todo = action(s);
    const summary = plain(s.contentSnippet);
    return (
        <li>
            <details open={open} className="group">
                <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex flex-wrap sm:flex-nowrap gap-x-4 gap-y-2 p-4 hover:bg-sky-50 rounded-xl">
                    <span className="sm:w-20 flex-shrink-0 max-sm:basis-full"><SeverityBadge severity={s.severity} /></span>
                    <span className="flex-1 min-w-0">
                        <span className="block text-base font-semibold text-slate-900 leading-snug break-words">{s.title}</span>
                        <span className="block text-sm text-slate-600 mt-1">{reason(s)}</span>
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
    const days = data.days.map(d => ({ date: d.date, serious: d.critical + d.high, rest: d.medium + d.low }));
    const failing = feeds ? feeds.enabled - feeds.healthy : 0;

    return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
            <PageHeader title={today} note={tactic ? `Showing stories about ${tacticName}.`
                : <>{open.length === 0 ? 'Nothing left to decide.' : `${open.length} ${open.length === 1 ? 'story needs' : 'stories need'} a decision.`} <Link to="/intelligence?time=24h" className="text-blue-700 underline">{data.articles24h.toLocaleString()} articles from the last 24 hours</Link> are in News.</>}>
                <ReportButton label="Download daily report" className="max-lg:hidden" />
            </PageHeader>

            <TacticStrip tactics={data.tactics} selected={tactic} onSelect={setTactic} />

            <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem] gap-6 items-start">
                <section aria-label={tactic ? `Stories about ${tacticName}` : 'Act on these first'}>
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

                <div className="space-y-8">
                    {days.length > 0 && (
                        <section aria-label="Articles in the last two weeks">
                            <h2 className="text-base font-semibold text-slate-900 mb-3">Articles in the last two weeks</h2>
                            <ResponsiveContainer width="100%" height={130}>
                                <BarChart data={days} margin={{ left: 0, right: 0, top: 4, bottom: 0 }} barCategoryGap={2} accessibilityLayer={false}>
                                    <XAxis dataKey="date" hide />
                                    <Tooltip cursor={{ fill: '#DBEAFE' }} labelFormatter={d => shortDay(String(d))} contentStyle={{ borderRadius: 8, border: '1px solid #BAE6FD', fontSize: 12, color: '#0F172A' }} itemStyle={{ color: '#0F172A' }} />
                                    <Bar dataKey="serious" name="Critical and high" stackId="a" fill="#1E3A8A" isAnimationActive={false} />
                                    <Bar dataKey="rest" name="Everything else" stackId="a" fill="#60A5FA" stroke="#F3F9FF" strokeWidth={1} isAnimationActive={false} />
                                </BarChart>
                            </ResponsiveContainer>
                            <p className="flex justify-between text-xs text-slate-600 border-t border-slate-300 pt-1.5"><span>{shortDay(days[0].date)}</span><span>{shortDay(days[days.length - 1].date)}</span></p>
                            <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-700">
                                <li className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#1E3A8A]" aria-hidden="true" />Critical and high</li>
                                <li className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#60A5FA]" aria-hidden="true" />Everything else</li>
                            </ul>
                            <table className="sr-only">
                                <caption>Articles per day</caption>
                                <thead><tr><th>Date</th><th>Critical and high</th><th>Everything else</th></tr></thead>
                                <tbody>{days.map(d => <tr key={d.date}><td>{shortDay(d.date)}</td><td>{d.serious}</td><td>{d.rest}</td></tr>)}</tbody>
                            </table>
                        </section>
                    )}

                    <section aria-label="Ransomware claims">
                        <h2 className="text-base font-semibold text-slate-900">Ransomware claims</h2>
                        <p className="text-sm text-slate-600 mt-1 mb-2">Named by the gangs, not confirmed. {data.victims7d.toLocaleString()}{data.victimsCapped && ' or more'} in the last 7 days.</p>
                        <ul className="border-y border-sky-200 divide-y divide-sky-200">
                            {data.victims.map(v => (
                                <li key={v.link}>
                                    <a href={v.link} target="_blank" rel="noopener noreferrer" className="flex justify-between gap-3 py-2.5 text-sm hover:underline">
                                        <span className="font-semibold text-slate-900 min-w-0 break-words">{v.victim?.name ?? v.title}</span>
                                        {v.victim && <span className="text-slate-600 flex-shrink-0">{v.victim.group}</span>}
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <Link to="/intelligence?view=victims" className="inline-flex items-center min-h-11 text-sm font-medium text-blue-700 underline">See all claims</Link>
                    </section>

                    {feeds?.checkedAt && (
                        <section aria-label="Feeds" className="bg-blue-100 rounded-2xl p-4">
                            <h2 className="text-base font-semibold !text-slate-900">{failing > 0 ? `${failing} of ${feeds.enabled} feeds need attention` : `All ${feeds.enabled} feeds are working`}</h2>
                            <p className="text-sm text-slate-700 mt-1">{failing > 0 && 'Some stories may be missing. '}Last collected at {new Date(feeds.checkedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.</p>
                            <Link to="/sources" className="inline-flex items-center min-h-11 text-sm font-semibold underline text-[#1E3A8A]">Check the feeds</Link>
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
