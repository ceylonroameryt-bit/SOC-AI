import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts';
import { ExternalLink } from 'lucide-react';
import { API_BASE } from '../config/api';
import SeverityBadge from '../components/workspace/SeverityBadge';
import VictimList, { type VictimItem } from '../components/workspace/VictimList';
import { useAccessibility } from '../context/AccessibilityContext';
import { SEVERITY_COLORS } from '../types/intelligence';

type Count = { name: string; count: number };
type Day = { date: string; critical: number; high: number; medium: number; low: number };
type Trends = {
    asOf: string | null;
    from: string | null;
    total: number;
    sourceCount: number;
    severity: Count[];
    categories: Count[];
    sources: Count[];
    days: Day[];
    priority: { title: string; link: string; source: string; severity: string; pubDate: string }[];
    victims: VictimItem[];
};

const SEVERITIES = [
    { key: 'critical', label: 'Critical', color: SEVERITY_COLORS.Critical },
    { key: 'high', label: 'High', color: SEVERITY_COLORS.High },
    { key: 'medium', label: 'Medium', color: SEVERITY_COLORS.Medium },
    { key: 'low', label: 'Low & info', color: SEVERITY_COLORS.Low },
] as const;

const INK = '#586C86';
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fmtFull = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const tooltipStyle = { borderRadius: 12, border: '1px solid #D6E8FB', boxShadow: '0 4px 16px rgba(27,100,190,.1)', fontSize: 12, color: '#0F2A47' };

const Card = ({ title, note, children, className = '' }: { title: string; note?: string; children: ReactNode; className?: string }) => (
    <section className={`bg-white border border-sky-100 rounded-2xl p-5 min-w-0 ${className}`}>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {note && <p className="text-xs text-slate-500 mt-0.5">{note}</p>}
        <div className="mt-4">{children}</div>
    </section>
);

const RankedBars = ({ data, animate }: { data: Count[]; animate: boolean }) => (
    <ResponsiveContainer width="100%" height={data.length * 34 + 8}>
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 44, top: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: INK }} />
            <Tooltip cursor={{ fill: '#F3F9FF' }} contentStyle={tooltipStyle} />
            <Bar dataKey="count" name="Articles" fill="#519ced" isAnimationActive={animate} animationDuration={500} barSize={16} radius={[0, 4, 4, 0]}>
                <LabelList dataKey="count" position="right" fontSize={12} fill="#0F2A47" />
            </Bar>
        </BarChart>
    </ResponsiveContainer>
);

const Dashboard = () => {
    const params = new URLSearchParams(useLocation().search);
    const time = params.get('time') || params.get('range') || 'all';
    const [data, setData] = useState<Trends | null>(null);
    const [error, setError] = useState(false);
    const { reducedMotion } = useAccessibility();

    useEffect(() => {
        const ctrl = new AbortController();
        const load = () => fetch(`${API_BASE}/api/dashboard/trends?time=${encodeURIComponent(time)}`, { signal: ctrl.signal })
            .then(res => {
                if (!res.ok) throw new Error(String(res.status));
                return res.json();
            })
            .then(d => { setData(d); setError(false); })
            .catch(e => { if (e.name !== 'AbortError') setError(true); });
        load();
        const timer = setInterval(load, 5 * 60 * 1000);
        return () => { clearInterval(timer); ctrl.abort(); };
    }, [time]);

    if (error) return (
        <div className="p-12 text-center" role="alert">
            <h1 className="text-lg font-semibold text-slate-900">Threat data is unavailable right now</h1>
            <p className="text-sm text-slate-500 mt-1">Reload the page in a minute to try again.</p>
        </div>
    );
    if (!data) return <div className="p-12 text-center text-sm text-slate-500" role="status">Loading overview…</div>;

    const sev = (name: string) => data.severity.find(s => s.name === name)?.count ?? 0;
    const severityBars = [
        { name: 'Critical', count: sev('Critical') },
        { name: 'High', count: sev('High') },
        { name: 'Medium', count: sev('Medium') },
        { name: 'Low & info', count: sev('Low') + sev('Informational') },
    ];
    const kpis = [
        { label: 'Articles', value: data.total },
        { label: 'Critical', value: sev('Critical') },
        { label: 'High', value: sev('High') },
        { label: 'Sources reporting', value: data.sourceCount },
    ];

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-900">Threat overview</h1>
                    {data.asOf && data.from && (
                        <p className="text-sm text-slate-500 mt-1">Articles published {fmtFull(data.from)} to {fmtFull(data.asOf)}</p>
                    )}
                </div>
            </header>

            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map(k => (
                    <div key={k.label} className="bg-white border border-sky-100 rounded-2xl p-5">
                        <dt className="text-xs text-slate-500">{k.label}</dt>
                        <dd className="text-3xl font-semibold text-slate-900 mt-1">{k.value.toLocaleString()}</dd>
                    </div>
                ))}
            </dl>

            {data.total === 0 ? (
                <Card title="No articles in this period"><p className="text-sm text-slate-500">Choose a longer time range.</p></Card>
            ) : (
                <>
                    <Card title="Articles per day by severity" note={`${fmtDate(data.days[0].date)} to ${fmtFull(data.days[data.days.length - 1].date)}`}>
                        <ul className="flex flex-wrap gap-4 mb-3 text-xs text-slate-600">
                            {SEVERITIES.map(s => (
                                <li key={s.key} className="flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />{s.label}
                                </li>
                            ))}
                        </ul>
                        <ResponsiveContainer width="100%" height={280}>
                            <AreaChart data={data.days} margin={{ left: -16, right: 8, top: 4, bottom: 0 }}>
                                <CartesianGrid vertical={false} stroke="#E6F0FA" />
                                <XAxis dataKey="date" tickFormatter={fmtDate} minTickGap={40} tickLine={false} axisLine={{ stroke: '#D6E8FB' }} tick={{ fontSize: 12, fill: INK }} />
                                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: INK }} />
                                <Tooltip labelFormatter={d => fmtFull(String(d))} contentStyle={tooltipStyle} />
                                {SEVERITIES.map(s => (
                                    <Area key={s.key} type="monotone" isAnimationActive={!reducedMotion} animationDuration={500} dataKey={s.key} name={s.label} stackId="a" stroke="#ffffff" strokeWidth={2} fill={s.color} fillOpacity={1} dot={data.days.length === 1} />
                                ))}
                            </AreaChart>
                        </ResponsiveContainer>
                        <details className="mt-3 text-xs text-slate-600">
                            <summary className="cursor-pointer text-blue-700">Show as table</summary>
                            <div className="max-h-64 overflow-auto mt-2">
                                <table className="w-full text-left">
                                    <thead><tr><th className="py-1">Date</th>{SEVERITIES.map(s => <th key={s.key}>{s.label}</th>)}</tr></thead>
                                    <tbody>{data.days.map(d => (
                                        <tr key={d.date} className="border-t border-sky-100"><td className="py-1">{fmtFull(d.date)}</td>{SEVERITIES.map(s => <td key={s.key}>{d[s.key]}</td>)}</tr>
                                    ))}</tbody>
                                </table>
                            </div>
                        </details>
                    </Card>

                    <div className="grid lg:grid-cols-3 gap-5">
                        <Card title="Severity">
                            <ResponsiveContainer width="100%" height={280}>
                                <BarChart data={severityBars} margin={{ left: 0, right: 0, top: 20, bottom: 0 }}>
                                    <XAxis dataKey="name" interval={0} tickLine={false} axisLine={{ stroke: '#D6E8FB' }} tick={{ fontSize: 12, fill: INK }} />
                                    <Tooltip cursor={{ fill: '#F3F9FF' }} contentStyle={tooltipStyle} />
                                    <Bar dataKey="count" name="Articles" isAnimationActive={!reducedMotion} animationDuration={500} barSize={24} radius={[4, 4, 0, 0]}>
                                        {severityBars.map((b, i) => <Cell key={b.name} fill={SEVERITIES[i].color} />)}
                                        <LabelList dataKey="count" position="top" fontSize={12} fill="#0F2A47" />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </Card>
                        <Card title="Threat types"><RankedBars animate={!reducedMotion} data={data.categories} /></Card>
                        <Card title="Most active sources" note="Up to 200 latest articles per source"><RankedBars animate={!reducedMotion} data={data.sources} /></Card>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-5 items-start">
                    <Card title="Critical and high news" note="The newest serious stories and warnings">
                        {data.priority.length === 0 && <p className="text-sm text-slate-600">None in this period.</p>}
                        <ul className="divide-y divide-sky-100">
                            {data.priority.map(a => (
                                <li key={a.link} className="py-3 first:pt-0 last:pb-0">
                                    <a href={a.link} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-4 text-slate-900 hover:text-blue-700">
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium break-words">{a.title}</span>
                                            <span className="block text-xs text-slate-500 mt-0.5">{a.source} · {fmtFull(a.pubDate)}</span>
                                        </span>
                                        <span className="flex items-center gap-2 flex-shrink-0"><SeverityBadge severity={a.severity} size="sm" /><ExternalLink className="w-4 h-4 text-slate-500" aria-hidden="true" /></span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <Link to="/intelligence" className="inline-block mt-4 text-sm font-medium text-blue-700 hover:underline">See all news</Link>
                    </Card>
                    <Card title="Ransomware victims" note="Named by the gangs themselves, not confirmed">
                        {data.victims.length === 0 ? <p className="text-sm text-slate-600">None in this period.</p> : <VictimList items={data.victims} />}
                        <Link to="/intelligence?view=victims" className="inline-block mt-4 text-sm font-medium text-blue-700 hover:underline">See all victims</Link>
                    </Card>
                    </div>
                </>
            )}
        </div>
    );
};

export default Dashboard;
