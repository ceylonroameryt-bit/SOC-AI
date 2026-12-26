import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LabelList } from 'recharts';
import { API_BASE } from '../../config/api';
import VictimList from '../workspace/VictimList';
import PageHeader from '../layout/PageHeader';

interface NewsItem {
    title: string;
    source: string;
    link: string;
    pubDate: string;
    severity?: string;
    contentSnippet?: string;
    victim?: { group: string; name: string };
}

interface SeverityStat {
    name: string;
    count: number;
}

// One blue ramp, darkest = most severe, listed in severity order.
const COLORS: Record<string, string> = { Critical: '#0e3d7e', High: '#2370cd', Medium: '#519ced', Low: '#84b9f3' };

const CriticalThreatsView = () => {
    const [news, setNews] = useState<NewsItem[]>([]);
    const [chartData, setChartData] = useState<SeverityStat[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const get = async (path: string) => {
                    const res = await fetch(`${API_BASE}${path}`);
                    if (!res.ok) throw new Error(String(res.status));
                    return res.json();
                };
                const [critical, high, statsData] = await Promise.all([
                    get('/api/news?time=7d&limit=200&severity=Critical'),
                    get('/api/news?time=7d&limit=200&severity=High'),
                    get('/api/dashboard/trends?time=7d')
                ]);
                setNews([...critical, ...high]);
                const counts: SeverityStat[] = statsData.severity || [];
                setChartData(Object.keys(COLORS).map(name => ({ name, count: counts.find(s => s.name === name)?.count ?? 0 })));
                setLoading(false);
            } catch (err) {
                console.error('Error fetching data:', err);
                setFailed(true);
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    const stories = news.filter(item => !item.victim); // critical first, then high
    const victims = news.filter(item => item.victim).sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate));

    if (failed) return <p role="alert" className="p-12 text-center text-sm text-slate-700">Threat data is unavailable right now. Reload the page in a minute to try again.</p>;

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
    );

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <PageHeader title="Critical threats" note="Critical and high items from the last 7 days." />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[['News and advisories', stories.length], ['Ransomware victims', victims.length]].map(([label, value]) => (
                    <div key={label} className="bg-white border border-sky-100 rounded-2xl p-5 flex flex-col justify-center">
                        <p className="text-xs text-slate-500">{label}</p>
                        <p className="text-3xl font-semibold text-slate-900 mt-1">{value}</p>
                    </div>
                ))}

                <div className="col-span-2 bg-white border border-sky-100 rounded-2xl p-5 flex flex-col">
                    <h2 className="text-sm font-semibold text-slate-900 mb-2">Articles by severity</h2>
                    <div className="flex-1 min-h-[120px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 44, left: 0, bottom: 5 }}>
                                <XAxis type="number" stroke="#94a3b8" fontSize={10} hide />
                                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={11} width={70} tickLine={false} axisLine={false} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#0f172a', borderRadius: '10px', boxShadow: '0 8px 24px rgba(15,23,42,0.08)' }}
                                    cursor={{ fill: '#f8fafc', opacity: 0.8 }}
                                />
                                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={14} isAnimationActive={false}>
                                    {chartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[entry.name]} />
                                    ))}
                                    <LabelList dataKey="count" position="right" fill="#334155" fontSize={12} />
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <ArticleList items={stories} />
                <section aria-label="Ransomware victims" className="bg-white border border-sky-100 rounded-2xl p-5 min-w-0">
                    <h2 className="text-base font-semibold text-slate-900">Ransomware victims</h2>
                    <p className="text-xs text-slate-500 mt-0.5 mb-2">Named by the gangs themselves, not confirmed</p>
                    {victims.length === 0
                        ? <p className="text-sm text-slate-600 py-8 text-center">None in the last 7 days</p>
                        : <div className="md:max-h-[70vh] md:overflow-y-auto custom-scrollbar pr-2"><VictimList items={victims} /></div>}
                </section>
            </div>
        </div>
    );
};

const ArticleList = ({ items }: { items: NewsItem[] }) => (
    <section aria-label="News and advisories" className="bg-white border border-sky-100 rounded-2xl p-5 min-w-0">
        <h2 className="text-base font-semibold text-slate-900">News and advisories</h2>
        {items.length === 0 ? (
            <p className="text-sm text-slate-600 py-8 text-center">None in the last 7 days</p>
        ) : (
            <div className="mt-2 divide-y divide-sky-100 md:max-h-[70vh] md:overflow-y-auto custom-scrollbar">
                {items.map((item, idx) => <NewsCard key={idx} item={item} />)}
            </div>
        )}
    </section>
);

const NewsCard = ({ item }: { item: NewsItem }) => (
    <a href={item.link} target="_blank" rel="noopener noreferrer" className="block py-3 px-1 hover:bg-sky-50 group">
        <span className="flex justify-between items-start gap-3">
            <span className="text-sm font-medium text-slate-900 group-hover:text-blue-700 leading-snug">{item.title}</span>
            <ExternalLink aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 flex-none mt-1" />
        </span>
        {item.contentSnippet && <span className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">{item.contentSnippet}</span>}
        <span className="block text-xs text-slate-500 mt-1.5">{item.severity} · {item.source}, {item.pubDate ? new Date(item.pubDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'no date'}</span>
    </a>
);

export default CriticalThreatsView;
