import { useState, useEffect } from 'react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';

interface Cluster {
    id: string;
    headline: string;
    severity: string;
    category: string;
    itemCount: number;
    sources: string[];
    firstSeen: string;
    lastSeen: string;
    items: Array<{ title: string; link: string; source: string; severity: string; pubDate: string }>;
}

interface BriefData {
    content: string | null;
    summary?: string;
    fallback?: string;
    error?: string;
    cached?: boolean;
    generatedAt?: number;
}

interface ClustersData {
    clusters: Cluster[];
    totalArticles: number;
    clustersFound: number;
    duplicatesSuppressed: number;
    deduplicationRate: number;
    generatedAt: string;
}

const SEVERITY_COLORS: Record<string, string> = {
    Critical: 'text-amber-800 bg-amber-50 border-amber-200',
    High:     'text-amber-700 bg-amber-50/70 border-amber-200',
    Medium:   'text-teal-800 bg-teal-50 border-teal-200',
    Low:      'text-slate-700 bg-slate-50 border-slate-200',
};

// Markdown-ish renderer for LLM output
const MarkdownText = ({ text }: { text: string }) => {
    const lines = text.split('\n');
    const renderSpan = (str: string) => {
        const parts = str.split(/(\*\*[^*]+\*\*)/g);
        return parts.map((part, idx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={idx} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
            }
            return part;
        });
    };

    return (
        <div className="space-y-3 font-sans">
            {lines.map((line, i) => {
                if (line.startsWith('## ')) {
                    return <h3 key={i} className="text-[#1E3A8A] font-semibold text-lg mt-5 first:mt-0">{renderSpan(line.replace('## ', ''))}</h3>;
                }
                if (line.startsWith('- ') || line.match(/^\d+\./)) {
                    const content = line.replace(/^- /, '').replace(/^\d+\.\s/, '');
                    return (
                        <div key={i} className="flex gap-2 text-slate-700 text-sm leading-relaxed">
                            <span className="text-[#1E3A8A] font-bold mt-0.5 flex-shrink-0">▸</span>
                            <span>{renderSpan(content)}</span>
                        </div>
                    );
                }
                if (line.trim()) {
                    return <p key={i} className="text-slate-700 text-sm leading-relaxed">{renderSpan(line)}</p>;
                }
                return null;
            })}
        </div>
    );
};

export default function AIBrief() {
    const [brief, setBrief] = useState<BriefData | null>(null);
    const [clusters, setClusters] = useState<ClustersData | null>(null);
    const [briefLoading, setBriefLoading] = useState(false);
    const [clustersLoading, setClustersLoading] = useState(false);
    const [clustersError, setClustersError] = useState<string | null>(null);
    const [expandedCluster, setExpandedCluster] = useState<string | null>(null);

    const loadBrief = async () => {
        setBriefLoading(true);
        try {
            const resp = await fetch(`${API_BASE}/api/ai/brief`);
            setBrief(await resp.json());
        } catch { setBrief({ content: null, error: 'Failed to connect to server.' }); }
        finally { setBriefLoading(false); }
    };

    const loadClusters = async () => {
        setClustersLoading(true);
        setClustersError(null);
        try {
            const resp = await fetch(`${API_BASE}/api/ai/clusters`);
            if (!resp.ok) throw new Error(`Server returned ${resp.status}`);
            const data = await resp.json();
            setClusters(data);
        } catch (err: unknown) {
            console.error('Failed to load clusters:', err);
            setClustersError(err instanceof Error ? err.message : 'Failed to load incident clusters');
        } finally { setClustersLoading(false); }
    };

    useEffect(() => {
        loadBrief();
        loadClusters();
    }, []);

    const briefContent = brief?.content || brief?.summary || brief?.fallback;

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            {/* Header */}
            <PageHeader title="Threat briefing" note="A summary of the last 24 hours, and articles that cover the same incident." />

            {/* Executive Briefing */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                        Summary
                        {brief?.cached && <span className="text-xs text-slate-500 font-normal">(saved copy)</span>}
                    </h2>
                    <button
                        onClick={loadBrief}
                        disabled={briefLoading}
                        className="btn-accent px-4 py-2 text-xs font-semibold flex items-center gap-2"
                    >
                        {briefLoading ? 'Loading…' : 'Refresh'}
                    </button>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs">
                    {briefLoading ? (
                        <div className="flex flex-col items-center justify-center p-14 gap-4 bg-slate-50">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1E3A8A]"></div>
                            <p className="text-slate-600 text-sm font-medium">Loading the briefing…</p>
                        </div>
                    ) : (
                        <>
                            <div className="proj-img-browser-bar flex items-center justify-between">
                                <span className="proj-img-url">Written</span>
                                <span className="text-slate-500 text-xs font-mono pr-2">
                                    {brief?.generatedAt ? new Date(brief.generatedAt).toLocaleString() : 'Live'}
                                </span>
                            </div>
                            <div className="p-6 bg-white">
                                {briefContent ? (
                                    <MarkdownText text={briefContent} />
                                ) : (
                                    <div className="text-center py-10 text-slate-500 space-y-3">
                                        <p className="font-bold text-slate-800">No briefing available</p>
                                        <p className="text-sm">Reload the page in a minute to try again.</p>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </section>

            {/* De-duplication Stats */}
            {clusters && (
                <div className="stats-strip">
                    <div className="stats-strip-inner">
                        <div className="strip-stat">
                            <div className="strip-num">{clusters.totalArticles}</div>
                            <div className="strip-label">Articles</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num">{clusters.clustersFound}</div>
                            <div className="strip-label">Incidents</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num">{clusters.deduplicationRate}%</div>
                            <div className="strip-label">Repeated coverage</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num">{clusters.duplicatesSuppressed}</div>
                            <div className="strip-label">Repeat articles grouped</div>
                        </div>
                    </div>
                </div>
            )}

            {/* Incident Clusters */}
            <section className="space-y-4 pb-8">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                        Same incident, several sources
                    </h2>
                    <button
                        onClick={loadClusters}
                        disabled={clustersLoading}
                        className="btn-secondary px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5"
                    >
                        {clustersLoading ? 'Loading…' : 'Refresh'}
                    </button>
                </div>

                {clustersLoading ? (
                    <div className="flex items-center justify-center h-32 bg-slate-50 rounded-2xl border border-slate-200">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#1E3A8A]"></div>
                    </div>
                ) : clustersError ? (
                    <div className="text-center py-10 bg-amber-50 rounded-2xl border border-amber-200 space-y-3">
                        <p className="text-amber-800 font-bold">Incidents could not be loaded</p>
                        <p className="text-slate-500 text-sm">{clustersError}</p>
                        <button onClick={loadClusters} className="btn-accent px-4 py-2 text-xs font-medium">
                            Retry
                        </button>
                    </div>
                ) : clusters?.clusters?.length ? (
                    <div className="space-y-3">
                        {clusters.clusters.slice(0, 30).map(cluster => (
                            <div key={cluster.id} className="metric-card p-0 overflow-hidden">
                                <button
                                    onClick={() => setExpandedCluster(expandedCluster === cluster.id ? null : cluster.id)}
                                    className="w-full text-left p-5 hover:bg-slate-50/80 transition-colors"
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                                                <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${SEVERITY_COLORS[cluster.severity] || SEVERITY_COLORS.Low}`}>
                                                    {cluster.severity}
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-md text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200">
                                                    {cluster.category}
                                                </span>
                                                {cluster.itemCount > 1 && (
                                                    <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200">
                                                        {cluster.itemCount} related articles
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-slate-900 font-semibold text-base leading-snug">{cluster.headline}</p>
                                            <p className="text-slate-500 text-xs mt-1.5 font-medium">
                                                Sources: {cluster.sources.slice(0, 3).join(', ')}{cluster.sources.length > 3 ? ` +${cluster.sources.length - 3} more` : ''}
                                            </p>
                                        </div>
                                        <div className="flex-shrink-0 text-slate-500 text-sm font-semibold">
                                            {expandedCluster === cluster.id ? '▲' : '▼'}
                                        </div>
                                    </div>
                                </button>

                                {expandedCluster === cluster.id && (
                                    <div className="border-t border-[#E2E8F0] divide-y divide-slate-100 bg-slate-50/50">
                                        {cluster.items.map((item, i) => (
                                            <a
                                                key={i}
                                                href={item.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-start gap-3 px-5 py-3.5 hover:bg-slate-100/80 transition-colors group"
                                            >
                                                <span className={`mt-1.5 flex-shrink-0 w-2 h-2 rounded-full ${item.severity === 'Critical' ? 'bg-amber-500' : item.severity === 'High' ? 'bg-amber-400' : 'bg-teal-500'}`}></span>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-slate-800 text-sm font-medium group-hover:text-teal-700 transition-colors line-clamp-2">{item.title}</p>
                                                    <p className="text-slate-500 text-xs mt-1">{item.source} · {new Date(item.pubDate).toLocaleDateString()}</p>
                                                </div>
                                                <span className="text-slate-500 group-hover:text-teal-700 text-sm transition-colors flex-shrink-0">↗</span>
                                            </a>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-12 text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
                        <p className="font-medium text-slate-600">No incidents to show yet.</p>
                    </div>
                )}
            </section>
        </div>
    );
}
