import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import {
    ExternalLink,
    Search,
    Calendar,
    Radio,
    ChevronRight,
    ChevronDown,
    Zap,
    Target
} from 'lucide-react';

interface MitreTechnique {
    id: string;
    name: string;
    tacticId: string;
    tacticName: string;
    tacticColor?: string;
    tacticIcon?: string;
    mitreUrl: string;
}

interface MitreTactic {
    id: string;
    name: string;
    shortName: string;
    icon: string;
    description: string;
    color: string;
    articleCount?: number;
    topTechniques?: Array<{ id: string; name: string; count: number }>;
}

interface ExtractedIOCs {
    ips: string[];
    hashes: string[];
    cves: string[];
    domains: string[];
}

interface NewsItem {
    id: string;
    title: string;
    link: string;
    pubDate: string;
    contentSnippet: string;
    source: string;
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    category: string;
    mitreTechniques: MitreTechnique[];
    mitreTactics: MitreTactic[];
    isMitreCategorized: boolean;
    extractedIOCs: ExtractedIOCs;
}

interface NewsApiResponse {
    articles: NewsItem[];
    tacticsSummary: MitreTactic[];
    totalCategorized: number;
    totalArticles: number;
    pagination: {
        page: number;
        limit: number;
        totalPages: number;
        totalCount: number;
    };
    coverageStats: {
        totalTactics: number;
        activeTactics: number;
        coveragePercent: number;
    };
}

const SEVERITY_STYLES: Record<string, { bg: string; text: string; border: string; glow: string }> = {
    Critical: {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
        glow: 'shadow-xs'
    },
    High: {
        bg: 'bg-amber-50/70',
        text: 'text-amber-700',
        border: 'border-amber-200',
        glow: 'shadow-xs'
    },
    Medium: {
        bg: 'bg-teal-50',
        text: 'text-teal-800',
        border: 'border-teal-200',
        glow: 'shadow-xs'
    },
    Low: {
        bg: 'bg-slate-50',
        text: 'text-slate-700',
        border: 'border-slate-200',
        glow: 'shadow-xs'
    },
};

export default function MitreNews() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    const selectedTacticParam = searchParams.get('tactic') || 'all';
    const selectedTechniqueParam = searchParams.get('technique') || 'all';
    const selectedSeverityParam = searchParams.get('severity') || 'all';
    const searchQueryParam = searchParams.get('q') || '';
    const pageParam = parseInt(searchParams.get('page') || '1');

    const [data, setData] = useState<NewsApiResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchInput, setSearchInput] = useState(searchQueryParam);
    const [viewMode, setViewMode] = useState<'feed' | 'grouped'>('feed');
    const [collapsedTactics, setCollapsedTactics] = useState<Record<string, boolean>>({});

    const fetchNews = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (selectedTacticParam !== 'all') params.set('tactic', selectedTacticParam);
            if (selectedTechniqueParam !== 'all') params.set('technique', selectedTechniqueParam);
            if (selectedSeverityParam !== 'all') params.set('severity', selectedSeverityParam);
            if (searchQueryParam) params.set('q', searchQueryParam);
            params.set('page', pageParam.toString());
            params.set('limit', '30');

            const resp = await fetch(`${API_BASE}/api/mitre/news?${params.toString()}`);
            if (!resp.ok) throw new Error('Failed to fetch categorized news');
            const json: NewsApiResponse = await resp.json();
            setData(json);
        } catch (err) {
            console.error('Error loading MITRE categorized news:', err);
        } finally {
            setLoading(false);
        }
    }, [selectedTacticParam, selectedTechniqueParam, selectedSeverityParam, searchQueryParam, pageParam]);

    useEffect(() => {
        fetchNews();
    }, [fetchNews]);

    const updateFilter = (key: string, value: string) => {
        const newParams = new URLSearchParams(searchParams);
        if (value === 'all' || !value) {
            newParams.delete(key);
        } else {
            newParams.set(key, value);
        }
        newParams.set('page', '1'); // reset to page 1 on filter change
        setSearchParams(newParams);
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        updateFilter('q', searchInput);
    };

    const handleClearFilters = () => {
        setSearchInput('');
        setSearchParams(new URLSearchParams());
    };

    const toggleTacticCollapse = (tacticId: string) => {
        setCollapsedTactics(prev => ({
            ...prev,
            [tacticId]: !prev[tacticId]
        }));
    };

    const activeTacticObj = data?.tacticsSummary.find(t => t.id === selectedTacticParam || t.shortName === selectedTacticParam);

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            {/* Header section */}
            <PageHeader title="News by technique" note="Articles sorted by the MITRE ATT&CK tactic or technique they mention.">
                <button onClick={() => navigate('/mitre')} className="btn-secondary px-4 py-2 text-sm">Heatmap</button>
                <button onClick={fetchNews} className="btn-secondary px-4 py-2 text-sm">Refresh</button>
            </PageHeader>

            {/* Quick Metrics Bar */}
            {data && (
                <div className="stats-strip">
                    <div className="stats-strip-inner">
                        <div className="strip-stat">
                            <div className="strip-num">{data.totalCategorized}</div>
                            <div className="strip-label">Articles with a technique</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num text-blue-700">
                                {data.coverageStats.activeTactics} <span className="text-xs font-semibold text-slate-500">/ 14</span>
                            </div>
                            <div className="strip-label">Tactics in the news</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num text-blue-700">{data.coverageStats.coveragePercent}%</div>
                            <div className="strip-label">Tactics covered</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num text-slate-600">{data.totalArticles}</div>
                            <div className="strip-label">All articles</div>
                        </div>
                    </div>
                </div>
            )}

            {/* 14 MITRE Tactics Navigation Ribbon */}
            <div className="bg-white border border-sky-100 rounded-2xl p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                        Filter by tactic
                    </span>
                    {selectedTacticParam !== 'all' && (
                        <button
                            onClick={() => updateFilter('tactic', 'all')}
                            className="text-xs text-blue-700 hover:underline font-bold transition-colors"
                        >
                            Show all tactics
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2">
                    <button
                        onClick={() => updateFilter('tactic', 'all')}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                            selectedTacticParam === 'all'
                                ? 'bg-blue-50 border-blue-200 shadow-xs ring-1 ring-blue-500'
                                : 'bg-[#F3F9FF] border-sky-100 hover:bg-sky-50'
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-sky-50 border border-sky-100 text-slate-600">
                                {data?.totalCategorized ?? 0}
                            </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 mt-1.5 truncate">All Tactics</p>
                        <p className="text-[10px] text-slate-500 truncate">Everything</p>
                    </button>

                    {data?.tacticsSummary.map(tactic => {
                        const isSelected = selectedTacticParam === tactic.id || selectedTacticParam === tactic.shortName;
                        const count = tactic.articleCount || 0;

                        return (
                            <button
                                key={tactic.id}
                                onClick={() => updateFilter('tactic', isSelected ? 'all' : tactic.id)}
                                className={`p-2.5 rounded-xl border text-left transition-all relative overflow-hidden group ${
                                    isSelected
                                        ? 'bg-blue-50 border-[#1E3A8A] shadow-xs ring-1 ring-[#1E3A8A]'
                                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                <div className="flex items-center justify-between mt-0.5">
                                    <span
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                            count > 0 ? 'bg-white text-slate-800 border border-slate-200' : 'text-slate-500'
                                        }`}
                                    >
                                        {count}
                                    </span>
                                </div>
                                <p className="text-xs font-bold text-slate-900 mt-1.5 truncate">{tactic.shortName}</p>
                                <p className="text-[10px] text-slate-500 truncate">{tactic.id}</p>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3 shadow-xs">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                    {/* Search box */}
                    <form onSubmit={handleSearchSubmit} className="flex-1 relative">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search threat reports, CVEs, techniques (e.g. ransomware, powershell, CVE-2024)..."
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1E3A8A] focus:bg-white transition-all shadow-xs"
                        />
                        {searchInput && (
                            <button
                                type="button"
                                onClick={() => { setSearchInput(''); updateFilter('q', ''); }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600 text-xs"
                            >
                                ×
                            </button>
                        )}
                    </form>

                    {/* Severity dropdown */}
                    <div className="flex items-center gap-2">
                        <select
                            value={selectedSeverityParam}
                            onChange={(e) => updateFilter('severity', e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-700 font-semibold focus:outline-none focus:border-[#1E3A8A]"
                        >
                            <option value="all">All Severities</option>
                            <option value="Critical">Critical</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>

                        {/* View Mode Toggle */}
                        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                            <button
                                onClick={() => setViewMode('feed')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                    viewMode === 'feed'
                                        ? 'bg-white text-slate-900 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                List
                            </button>
                            <button
                                onClick={() => setViewMode('grouped')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                    viewMode === 'grouped'
                                        ? 'bg-white text-slate-900 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                By tactic
                            </button>
                        </div>
                    </div>
                </div>

                {/* Active filter badges */}
                {(selectedTacticParam !== 'all' || selectedTechniqueParam !== 'all' || selectedSeverityParam !== 'all' || searchQueryParam) && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0] text-xs">
                        <span className="text-slate-500">Active Filters:</span>
                        {selectedTacticParam !== 'all' && (
                            <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg flex items-center gap-1.5">
                                Tactic: {activeTacticObj?.name || selectedTacticParam}
                                <button onClick={() => updateFilter('tactic', 'all')} aria-label="Remove filter" className="hover:text-blue-950 font-bold">×</button>
                            </span>
                        )}
                        {selectedTechniqueParam !== 'all' && (
                            <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg flex items-center gap-1.5">
                                Technique: {selectedTechniqueParam}
                                <button onClick={() => updateFilter('technique', 'all')} aria-label="Remove filter" className="hover:text-blue-950 font-bold">×</button>
                            </span>
                        )}
                        {selectedSeverityParam !== 'all' && (
                            <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg flex items-center gap-1.5">
                                Severity: {selectedSeverityParam}
                                <button onClick={() => updateFilter('severity', 'all')} aria-label="Remove filter" className="hover:text-blue-950 font-bold">×</button>
                            </span>
                        )}
                        {searchQueryParam && (
                            <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg flex items-center gap-1.5">
                                Query: "{searchQueryParam}"
                                <button onClick={() => { setSearchInput(''); updateFilter('q', ''); }} aria-label="Remove filter" className="hover:text-blue-950 font-bold">×</button>
                            </span>
                        )}
                        <button
                            onClick={handleClearFilters}
                            className="text-xs text-slate-500 hover:text-red-400 underline transition-colors ml-auto"
                        >
                            Clear All Filters
                        </button>
                    </div>
                )}
            </div>

            {/* Content Display */}
            {loading ? (
                <div className="flex flex-col items-center justify-center p-16 space-y-4">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                    <p className="text-slate-500 text-sm">Loading articles…</p>
                </div>
            ) : data?.articles.length === 0 ? (
                <div className="bg-white border border-sky-100 rounded-2xl p-12 text-center space-y-3">
                    <h3 className="text-base font-semibold text-slate-900">No articles match these filters</h3>
                    <p className="text-slate-500 text-sm max-w-md mx-auto">
                        Try selecting another MITRE tactic, clearing search keywords, or selecting "All Tactics".
                    </p>
                    <button
                        onClick={handleClearFilters}
                        className="mt-3 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold"
                    >
                        Reset All Filters
                    </button>
                </div>
            ) : viewMode === 'feed' ? (
                /* ── Standard Feed View ───────────────────────────────────────── */
                <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                        <span>
                            Showing {data?.articles.length} of {data?.pagination.totalCount} categorized threat reports
                        </span>
                        <span>
                            Page {data?.pagination.page} of {data?.pagination.totalPages || 1}
                        </span>
                    </div>

                    <div className="grid gap-4">
                        {data?.articles.map((item) => (
                            <NewsArticleCard
                                key={item.id}
                                item={item}
                                onSelectTechnique={(techId) => updateFilter('technique', techId)}
                                onSelectTactic={(tacId) => updateFilter('tactic', tacId)}
                                onEnrich={(ioc) => navigate(`/enrich?ioc=${encodeURIComponent(ioc)}`)}
                            />
                        ))}
                    </div>

                    {/* Pagination */}
                    {data && data.pagination.totalPages > 1 && (
                        <div className="flex items-center justify-center gap-2 pt-4">
                            <button
                                disabled={data.pagination.page <= 1}
                                onClick={() => updateFilter('page', (data.pagination.page - 1).toString())}
                                className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-medium text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-700"
                            >
                                Previous
                            </button>
                            <span className="text-xs text-slate-500 px-3">
                                Page {data.pagination.page} of {data.pagination.totalPages}
                            </span>
                            <button
                                disabled={data.pagination.page >= data.pagination.totalPages}
                                onClick={() => updateFilter('page', (data.pagination.page + 1).toString())}
                                className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-medium text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-700"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </div>
            ) : (
                /* ── Grouped View by 14 MITRE Tactics ─────────────────────────── */
                <div className="space-y-4">
                    {data?.tacticsSummary.map((tactic) => {
                        const matchingArticles = (data?.articles || []).filter(art =>
                            art.mitreTactics.some(t => t.id === tactic.id)
                        );
                        const isCollapsed = collapsedTactics[tactic.id];

                        if (selectedTacticParam !== 'all' && selectedTacticParam !== tactic.id && selectedTacticParam !== tactic.shortName) {
                            return null;
                        }

                        return (
                            <div
                                key={tactic.id}
                                className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-xs"
                            >
                                <button
                                    onClick={() => toggleTacticCollapse(tactic.id)}
                                    className="w-full p-4 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
                                >
                                    <div className="flex items-center gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="font-semibold text-slate-900 text-base">
                                                    {tactic.name}
                                                </h3>
                                                <span className="text-xs font-mono font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                                                    {tactic.id}
                                                </span>
                                            </div>
                                            <p className="text-slate-500 text-xs mt-0.5">
                                                {tactic.description}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <span className="px-3 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full text-xs font-semibold">
                                            {matchingArticles.length} Article{matchingArticles.length !== 1 ? 's' : ''}
                                        </span>
                                        {isCollapsed ? (
                                            <ChevronRight className="w-5 h-5 text-slate-400" />
                                        ) : (
                                            <ChevronDown className="w-5 h-5 text-slate-400" />
                                        )}
                                    </div>
                                </button>

                                {!isCollapsed && (
                                    <div className="p-4 border-t border-[#E2E8F0] bg-slate-50/50 space-y-3">
                                        {matchingArticles.length === 0 ? (
                                            <p className="text-slate-500 text-xs italic py-2">
                                                No current articles tagged with {tactic.name}.
                                            </p>
                                        ) : (
                                            matchingArticles.map(item => (
                                                <NewsArticleCard
                                                    key={item.id}
                                                    item={item}
                                                    onSelectTechnique={(techId) => updateFilter('technique', techId)}
                                                    onSelectTactic={(tacId) => updateFilter('tactic', tacId)}
                                                    onEnrich={(ioc) => navigate(`/enrich?ioc=${encodeURIComponent(ioc)}`)}
                                                />
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// ── Single Article Card Component ───────────────────────────────────────────────
function NewsArticleCard({
    item,
    onSelectTechnique,
    onSelectTactic,
    onEnrich,
}: {
    item: NewsItem;
    onSelectTechnique: (id: string) => void;
    onSelectTactic: (id: string) => void;
    onEnrich: (ioc: string) => void;
}) {
    const sev = SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.Medium;
    const formattedDate = new Date(item.pubDate).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });

    const allIOCs = [
        ...item.extractedIOCs.cves,
        ...item.extractedIOCs.ips,
        ...item.extractedIOCs.hashes,
    ];

    return (
        <div className="metric-card space-y-3.5 bg-white">
            {/* Top row: Severity, Category, Source, Date */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border ${sev.bg} ${sev.text} ${sev.border}`}>
                        {item.severity}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {item.category}
                    </span>
                    <span className="text-xs text-slate-600 flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
                        <Radio className="w-3 h-3 text-[#1E3A8A]" />
                        {item.source}
                    </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{formattedDate}</span>
                </div>
            </div>

            {/* Title & Link */}
            <div>
                <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base lg:text-lg font-semibold text-slate-900 hover:text-[#1E3A8A] transition-colors inline-flex items-start gap-2 group leading-snug"
                >
                    <span>{item.title}</span>
                    <ExternalLink className="w-4 h-4 opacity-50 group-hover:opacity-100 flex-shrink-0 mt-1 transition-opacity text-[#1E3A8A]" />
                </a>
            </div>

            {/* Snippet */}
            {item.contentSnippet && (
                <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {item.contentSnippet}
                </p>
            )}

            {/* MITRE Badges Section */}
            <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
                        <Target className="w-3 h-3 text-[#1E3A8A]" /> MITRE ATT&CK:
                    </span>

                    {item.mitreTechniques.length === 0 ? (
                        <span className="text-xs text-slate-500 italic">General Threat Activity</span>
                    ) : (
                        item.mitreTechniques.map((tech) => (
                            <div
                                key={tech.id}
                                className="inline-flex items-center rounded-lg bg-slate-50 border border-slate-200 hover:border-blue-400 text-xs overflow-hidden transition-all group shadow-2xs"
                            >
                                <button
                                    onClick={() => onSelectTactic(tech.tacticId)}
                                    className="px-2 py-0.5 bg-blue-50 text-blue-900 group-hover:bg-[#2563EB] group-hover:text-white font-bold border-r border-slate-200 transition-colors flex items-center gap-1"
                                    title={`Tactic: ${tech.tacticName}`}
                                >
                                    <span>{tech.id}</span>
                                </button>
                                <button
                                    onClick={() => onSelectTechnique(tech.id)}
                                    className="px-2 py-0.5 text-slate-700 hover:text-[#1E3A8A] font-medium transition-colors"
                                    title={tech.name}
                                >
                                    {tech.name}
                                </button>
                                <a
                                    href={tech.mitreUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-1.5 py-0.5 text-slate-500 hover:text-[#1E3A8A] border-l border-slate-200 hover:bg-slate-100"
                                    title="View technique on MITRE site"
                                >
                                    ↗
                                </a>
                            </div>
                        ))
                    )}
                </div>

                {/* Extracted IOCs & Hunt Action */}
                {allIOCs.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
                            <Zap className="w-3 h-3 text-amber-600" /> Detected IOCs:
                        </span>
                        {allIOCs.slice(0, 5).map((ioc, idx) => (
                            <button
                                key={idx}
                                onClick={() => onEnrich(ioc)}
                                className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 hover:border-amber-400 text-amber-800 font-mono text-[11px] transition-colors flex items-center gap-1 shadow-2xs"
                                title="Click to auto-enrich indicator"
                            >
                                <span>{ioc}</span>
                            </button>
                        ))}
                        {allIOCs.length > 5 && (
                            <span className="text-[10px] text-slate-500 font-medium">+{allIOCs.length - 5} more</span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
