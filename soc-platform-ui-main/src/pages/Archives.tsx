import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Search, ShieldAlert, Globe } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';

interface ThreatItem {
    id: string;
    type: string;
    severity: string;
    source: string;
    description: string;
    timestamp: string;
}

interface NewsItem {
    title: string;
    source: string;
    link: string;
    pubDate: string;
    severity?: string;
}

const Archives = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const queryParam = searchParams.get('q') || '';

    const [activeTab, setActiveTab] = useState<'threats' | 'news'>('news');
    const [threats, setThreats] = useState<ThreatItem[]>([]);
    const [news, setNews] = useState<NewsItem[]>([]);
    const [searchTerm, setSearchTerm] = useState(queryParam);
    const [loading, setLoading] = useState(true);

    // Synchronize search term if URL query parameter changes (e.g., browser back/forward or global search redirect)
    useEffect(() => {
        setSearchTerm(queryParam);
    }, [queryParam]);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [threatsRes, newsRes] = await Promise.all([
                    fetch(`${API_BASE}/api/threats`),
                    fetch(`${API_BASE}/api/news?limit=2000`)
                ]);
                const threatsData = await threatsRes.json();
                const newsData = await newsRes.json();
                const loadedThreats = Array.isArray(threatsData) ? threatsData : [];
                const loadedNews = Array.isArray(newsData) ? newsData : (Array.isArray(newsData?.news) ? newsData.news : []);
                setThreats(loadedThreats);
                setNews(loadedNews);

                // If initial query has results in news but none in threats, auto-switch tab
                if (queryParam) {
                    const qLower = queryParam.toLowerCase();
                    const hasThreats = loadedThreats.some((t: ThreatItem) =>
                        t.type?.toLowerCase().includes(qLower) || t.description?.toLowerCase().includes(qLower)
                    );
                    const hasNews = loadedNews.some((n: NewsItem) =>
                        n.title?.toLowerCase().includes(qLower) || n.source?.toLowerCase().includes(qLower)
                    );
                    if (!hasThreats && hasNews) {
                        setActiveTab('news');
                    }
                }
            } catch (error) {
                console.error('Error loading archives:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [queryParam]);

    const handleSearchChange = (val: string) => {
        setSearchTerm(val);
        const newParams = new URLSearchParams(searchParams);
        if (val.trim()) {
            newParams.set('q', val);
        } else {
            newParams.delete('q');
        }
        setSearchParams(newParams, { replace: true });
    };

    const getSeverityColor = (severity?: string) => {
        switch (severity) {
            case 'Critical': return 'text-amber-800 border-amber-200 bg-amber-50';
            case 'High': return 'text-amber-700 border-amber-200 bg-amber-50/70';
            case 'Medium': return 'text-teal-800 border-teal-200 bg-teal-50';
            case 'Low': return 'text-slate-700 border-slate-200 bg-slate-50';
            default: return 'text-slate-700 border-slate-200 bg-slate-100';
        }
    };

    const filteredThreats = threats.filter(t =>
        (t.type || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.source || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredNews = news.filter(n =>
        (n.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (n.source || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            {/* Header */}
            <PageHeader title="Archive" note={`${threats.length + news.length} records.`}>
                    <div className="relative">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search archives..."
                            value={searchTerm}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            className="bg-white border border-[#CBD5E1] text-slate-800 text-sm rounded-xl pl-10 pr-4 py-2 focus:border-[#1E3A8A] focus:ring-1 focus:ring-[#1E3A8A] outline-none w-full sm:w-64 shadow-sm"
                        />
                    </div>
            </PageHeader>

            {/* Tabs */}
            <div className="flex gap-3 border-b border-[#E2E8F0] pb-2">
                <button
                    onClick={() => setActiveTab('threats')}
                    className={`px-4 py-2 text-sm font-semibold rounded-xl flex items-center gap-2 transition-all ${
                        activeTab === 'threats'
                            ? 'bg-[#2563EB] text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Threats ({filteredThreats.length})</span>
                </button>
                <button
                    onClick={() => setActiveTab('news')}
                    className={`px-4 py-2 text-sm font-semibold rounded-xl flex items-center gap-2 transition-all ${
                        activeTab === 'news'
                            ? 'bg-[#2563EB] text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                >
                    <Globe className="w-4 h-4" />
                    <span>Articles ({filteredNews.length})</span>
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto custom-scrollbar pb-12">
                {loading ? (
                    <div className="text-center py-20 text-slate-500 font-medium animate-pulse">Loading archives...</div>
                ) : (
                    <>
                        {activeTab === 'threats' && (
                            <div className="space-y-3.5">
                                {filteredThreats.map((t, idx) => (
                                    <div key={idx} className="metric-card">
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="flex items-center gap-3">
                                                <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase border ${getSeverityColor(t.severity)}`}>
                                                    {t.severity}
                                                </span>
                                                <span className="text-slate-900 font-semibold text-base">{t.type}</span>
                                            </div>
                                            <span className="text-xs text-slate-500 font-mono">{new Date(t.timestamp).toLocaleString()}</span>
                                        </div>
                                        <p className="text-sm text-slate-600 mb-2 leading-relaxed">{t.description}</p>
                                        <div className="text-xs text-slate-500 font-mono">
                                            Source: <span className="text-slate-700 font-semibold">{t.source}</span> | ID: <span className="text-blue-900">{t.id}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === 'news' && (
                            <div className="space-y-3.5">
                                {filteredNews.map((n, idx) => (
                                    <div key={idx} className="metric-card flex justify-between items-center gap-4">
                                        <div className="flex-1">
                                            <h4 className="text-slate-900 font-semibold text-base hover:text-[#1E3A8A] transition-colors">
                                                <a href={n.link} target="_blank" rel="noopener noreferrer">{n.title}</a>
                                            </h4>
                                            <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                                                <span className="font-medium text-slate-700">{n.source}</span>
                                                <span>•</span>
                                                <span>{new Date(n.pubDate).toLocaleString()}</span>
                                                {n.severity && (
                                                    <span className={`${getSeverityColor(n.severity)} px-2 py-0.5 rounded text-[10px] font-bold uppercase border`}>
                                                        {n.severity}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <a
                                            href={n.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2.5 text-slate-500 hover:text-[#1E3A8A] hover:bg-slate-100 rounded-xl transition-colors shrink-0"
                                        >
                                            <FileText className="w-5 h-5" />
                                        </a>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default Archives;
