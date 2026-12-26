import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';

interface Technique {
    techniqueId: string;
    name: string;
    tacticId: string;
    tacticName: string;
    hitCount: number;
    linkedItems: string[];
}

interface Tactic {
    id: string;
    name: string;
    shortName: string;
    techniques: Technique[];
}

interface HeatmapData {
    tactics: Tactic[];
    totalTechniques: number;
    activeTechniques: number;
    lastUpdated: string;
}

const getHeatColor = (hitCount: number, maxHits: number): string => {
    if (hitCount === 0 || maxHits === 0) return 'bg-slate-50/80 border-slate-200 text-slate-600 hover:bg-slate-100/90';
    // Log scale: one very common technique would otherwise leave every other cell the same colour.
    const ratio = Math.log1p(hitCount) / Math.log1p(maxHits);
    if (ratio >= 0.75) return 'bg-blue-300 border-blue-400 text-slate-900 shadow-sm font-semibold';
    if (ratio >= 0.50) return 'bg-blue-200 border-blue-300 text-slate-900 shadow-sm font-semibold';
    if (ratio >= 0.25) return 'bg-blue-100 border-blue-200 text-slate-900 shadow-sm font-medium';
    return 'bg-blue-50 border-blue-100 text-slate-800 font-medium';
};

export default function MitreHeatmap() {
    const navigate = useNavigate();
    const [data, setData] = useState<HeatmapData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedTechnique, setSelectedTechnique] = useState<Technique | null>(null);
    const [filter, setFilter] = useState<'all' | 'active'>('all');

    const fetchHeatmap = async () => {
        setError(null);
        setLoading(true);
        try {
            const resp = await fetch(`${API_BASE}/api/mitre/heatmap`);
            if (!resp.ok) throw new Error(`Server returned ${resp.status}`);
            const json = await resp.json();
            if (!json?.tactics) throw new Error('Invalid heatmap data received');
            setData(json);
        } catch (err: unknown) {
            console.error('Failed to fetch MITRE heatmap:', err);
            setError(err instanceof Error ? err.message : 'Failed to load MITRE heatmap data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchHeatmap(); }, []);

    const maxHits = data
        ? Math.max(...data.tactics.flatMap(t => t.techniques.map(te => te.hitCount)), 1)
        : 1;

    const totalActive = data?.activeTechniques ?? 0;

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            {/* Header */}
            <PageHeader title="ATT&CK heatmap" note="How often the news mentions each attack technique. Darker means more articles. Select one for details.">
                <button onClick={() => navigate('/mitre-news')} className="btn-secondary px-4 py-2 text-sm">News by technique</button>
                <button onClick={fetchHeatmap} className="btn-secondary px-4 py-2 text-sm">Refresh</button>
            </PageHeader>

            {/* Stats Bar */}
            {data && (
                <div className="stats-strip">
                    <div className="stats-strip-inner">
                        <div className="strip-stat">
                            <div className="strip-num">{data.totalTechniques}</div>
                            <div className="strip-label">Techniques tracked</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num text-blue-700">{data.activeTechniques}</div>
                            <div className="strip-label">In the news</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num text-blue-700">{data.tactics.length}</div>
                            <div className="strip-label">Tactics</div>
                        </div>
                        <div className="strip-divider hidden md:block" />
                        <div className="strip-stat">
                            <div className="strip-num text-blue-500">{maxHits}</div>
                            <div className="strip-label">Most articles for one technique</div>
                        </div>
                    </div>
                </div>
            )}

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-600">
                <div role="group" aria-label="Techniques shown" className="flex gap-2">
                    <button
                        onClick={() => setFilter('all')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                            filter === 'all' ? 'bg-blue-600 text-white font-bold' : 'bg-white text-slate-600 border border-sky-100 hover:bg-sky-50'
                        }`}
                    >
                        All techniques
                    </button>
                    <button
                        onClick={() => setFilter('active')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                            filter === 'active' ? 'bg-blue-600 text-white font-bold' : 'bg-white text-slate-600 border border-sky-100 hover:bg-sky-50'
                        }`}
                    >
                        In the news ({totalActive})
                    </button>
                </div>
                {[
                    { label: 'No articles', cls: 'bg-slate-50 border border-slate-200' },
                    { label: 'Few', cls: 'bg-blue-50 border border-blue-100' },
                    { label: 'Some', cls: 'bg-blue-100 border border-blue-200' },
                    { label: 'Many', cls: 'bg-blue-200 border border-blue-300' },
                    { label: 'Most', cls: 'bg-blue-300 border border-blue-400' },
                ].map(item => (
                    <div key={item.label} className="flex items-center gap-1.5">
                        <div className={`w-3.5 h-3.5 rounded-md ${item.cls}`}></div>
                        <span className="text-xs font-medium">{item.label}</span>
                    </div>
                ))}
            </div>

            {loading ? (
                <div className="flex items-center justify-center h-64">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500"></div>
                </div>
            ) : error ? (
                <div className="flex flex-col items-center justify-center h-64 gap-4 bg-white p-6 rounded-2xl border border-blue-200">
                    <p className="text-blue-700 font-semibold">The heatmap could not be loaded</p>
                    <p className="text-slate-500 text-sm text-center max-w-md">{error}</p>
                    <button onClick={fetchHeatmap} className="btn-accent px-4 py-2 text-xs font-medium">
                        Retry
                    </button>
                </div>
            ) : (
                /* Matrix Horizontal Scroll Container */
                <div className="overflow-x-auto pb-4 custom-scrollbar rounded-2xl border border-sky-100 p-4 bg-white">
                    <div className="flex gap-2.5 min-w-max">
                        {data?.tactics.map(tactic => {
                            const techniques = filter === 'active'
                                ? tactic.techniques.filter(t => t.hitCount > 0)
                                : tactic.techniques;

                            if (filter === 'active' && techniques.length === 0) return null;

                            return (
                                <div key={tactic.id} className="flex flex-col gap-1.5" style={{ minWidth: '140px', maxWidth: '160px' }}>
                                    {/* Tactic header */}
                                    <div className="bg-[#F3F9FF] border border-sky-100 shadow-xs rounded-xl p-2.5 text-center mb-1">
                                        <p className="text-slate-900 font-bold text-xs leading-tight truncate">{tactic.name}</p>
                                        <p className="text-blue-700 text-[10px] mt-0.5 font-mono font-semibold">{tactic.id}</p>
                                    </div>

                                    {/* Technique cells */}
                                    {techniques.map(tech => (
                                        <button
                                            key={tech.techniqueId}
                                            onClick={() => setSelectedTechnique(selectedTechnique?.techniqueId === tech.techniqueId ? null : tech)}
                                            className={`rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${getHeatColor(tech.hitCount, maxHits)} ${
                                                selectedTechnique?.techniqueId === tech.techniqueId ? 'ring-2 ring-blue-500 shadow-md' : ''
                                            }`}
                                        >
                                            <p className="text-[10px] font-mono opacity-80">{tech.techniqueId}</p>
                                            <p className="text-[11px] font-medium leading-snug mt-0.5 line-clamp-2">{tech.name}</p>
                                            {tech.hitCount > 0 && (
                                                <p className="text-[10px] mt-1 font-bold">
                                                    {tech.hitCount} article{tech.hitCount !== 1 ? 's' : ''}
                                                </p>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Technique Detail Drawer Modal */}
            {selectedTechnique && (
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40"
                        onClick={() => setSelectedTechnique(null)}
                    />
                    <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-white border-l border-sky-100 shadow-md z-50 overflow-y-auto animate-slide-in-right custom-scrollbar">
                        <div className="p-6 space-y-4">
                            <div className="flex items-start justify-between">
                                <div>
                                    <span className="text-xs font-mono text-blue-700 bg-sky-50 border border-sky-100 px-2 py-0.5 rounded-md font-bold">
                                        {selectedTechnique.techniqueId}
                                    </span>
                                    <h2 className="text-xl font-semibold text-slate-900 mt-2 leading-snug">{selectedTechnique.name}</h2>
                                    <p className="text-slate-500 text-xs mt-1">Tactic: {selectedTechnique.tacticName}</p>
                                </div>
                                <button
                                    onClick={() => setSelectedTechnique(null)}
                                    aria-label="Close" className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-sky-50 transition-colors text-2xl leading-none"
                                >×</button>
                            </div>

                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                                <p className="text-slate-500 text-xs uppercase tracking-wider mb-1 font-bold">Articles</p>
                                <div className="flex items-center gap-3">
                                    <p className="text-3xl font-semibold font-display text-blue-600">{selectedTechnique.hitCount}</p>
                                    <p className="text-slate-600 text-xs">mention this technique</p>
                                </div>
                                <div className="mt-3 h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-blue-600 rounded-full transition-all"
                                        style={{ width: `${maxHits > 0 ? (selectedTechnique.hitCount / maxHits) * 100 : 0}%` }}
                                    ></div>
                                </div>
                            </div>

                            {selectedTechnique.hitCount > 0 && (
                                <button
                                    onClick={() => navigate(`/mitre-news?technique=${selectedTechnique.techniqueId}`)}
                                    className="w-full py-2.5 px-4 btn-accent text-xs font-semibold flex items-center justify-center gap-2"
                                >
                                    See the articles ({selectedTechnique.hitCount})
                                </button>
                            )}

                            <a
                                href={`https://attack.mitre.org/techniques/${selectedTechnique.techniqueId}/`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl p-4 transition-all group"
                            >
                                
                                <div>
                                    <p className="text-[#1E3A8A] font-bold text-xs group-hover:underline">
                                        View on MITRE ATT&amp;CK Documentation
                                    </p>
                                    <p className="text-slate-500 text-[11px] mt-0.5">attack.mitre.org</p>
                                </div>
                            </a>

                            {selectedTechnique.hitCount === 0 && (
                                <div className="text-center py-8 text-slate-500">
                                    <p className="text-xs">No articles mention this technique yet.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
