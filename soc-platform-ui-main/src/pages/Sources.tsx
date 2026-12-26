import { useState, useEffect } from 'react';
import { Shield, Globe, ExternalLink, Search } from 'lucide-react';
import axios from 'axios';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';

interface Source {
    id?: string;
    name: string;
    url: string;
    type: string;
    category: string;
    status?: 'unknown' | 'healthy' | 'degraded' | 'failed' | 'stale' | 'disabled' | string;
    permissionOutcome?: 'permitted_for_intended_use' | 'restricted' | 'denied' | 'pending' | string;
    description?: string;
    disabledReason?: string;
    health?: { lastError?: string | null };
    rules?: {
        fetchingPermitted?: boolean;
        displayingPermitted?: boolean;
    };
}

const Sources = () => {
    const [sources, setSources] = useState<Source[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedHealth, setSelectedHealth] = useState<string | null>(null);

    useEffect(() => {
        const fetchSources = async () => {
            try {
                const response = await axios.get(`${API_BASE}/api/sources`);
                setSources(response.data);
            } catch (error) {
                console.error('Error fetching sources:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchSources();
    }, []);

    const categories = Array.from(new Set(sources.map(s => s.category).filter(Boolean)));

    const filteredSources = sources.filter(source => {
        const matchesSearch = source.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            source.type.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = selectedCategory ? source.category === selectedCategory : true;
        const matchesHealth = selectedHealth ? (source.status || 'unknown').toLowerCase() === selectedHealth.toLowerCase() : source.status !== 'disabled';
        return matchesSearch && matchesCategory && matchesHealth;
    });

    const getHealthBadge = (status?: string) => {
        const s = (status || 'unknown').toLowerCase();
        switch (s) {
            case 'healthy':
                return { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', dot: 'bg-blue-600', label: 'Healthy' };
            case 'degraded':
                return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Degraded' };
            case 'failed':
                return { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Failed' };
            case 'stale':
                return { bg: 'bg-slate-100', border: 'border-slate-300', text: 'text-slate-700', dot: 'bg-slate-400', label: 'Stale' };
            case 'disabled':
                return { bg: 'bg-slate-100', border: 'border-slate-200', text: 'text-slate-500', dot: 'bg-slate-400', label: 'Switched off' };
            default:
                return { bg: 'bg-slate-50', border: 'border-slate-200', text: 'text-slate-600', dot: 'bg-slate-400', label: 'Untested / Unknown' };
        }
    };

    const getPermissionBadge = (outcome?: string, rules?: { fetchingPermitted?: boolean; displayingPermitted?: boolean }) => {
        const o = (outcome || 'pending').toLowerCase();
        // If technical rules explicitly forbid fetching or displaying, cannot be Permitted
        if (rules && (rules.fetchingPermitted === false || rules.displayingPermitted === false)) {
            return { label: 'Restricted', color: 'bg-amber-50 text-amber-700 border-amber-200' };
        }
        switch (o) {
            case 'permitted_for_intended_use':
                return { label: 'Permitted', color: 'bg-blue-50 text-blue-700 border-blue-200' };
            case 'restricted':
                return { label: 'Restricted', color: 'bg-amber-50 text-amber-700 border-amber-200' };
            case 'denied':
                return { label: 'Denied', color: 'bg-rose-50 text-rose-700 border-rose-200' };
            default:
                return { label: 'Pending Review', color: 'bg-slate-50 text-slate-600 border-slate-200' };
        }
    };

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            {/* Header */}
            <PageHeader
                title="Sources"
                note={`${sources.filter(s => s.status === 'healthy').length} of ${sources.filter(s => s.status !== 'disabled').length} active feeds are working.`}
            >
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Search sources..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-white border border-sky-100 text-slate-900 placeholder-slate-500 pl-10 pr-4 py-2 rounded-xl text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 w-full sm:w-56 shadow-xs"
                        />
                    </div>
                    <select
                        value={selectedHealth || ''}
                        onChange={(e) => setSelectedHealth(e.target.value || null)}
                        className="bg-white border border-sky-100 text-slate-900 px-3 py-2 rounded-xl text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-xs font-medium"
                    >
                        <option value="">All active feeds</option>
                        <option value="healthy">Healthy</option>
                        <option value="degraded">Degraded</option>
                        <option value="failed">Failed</option>
                        <option value="stale">Stale</option>
                        <option value="unknown">Unknown</option>
                        <option value="disabled">Switched off</option>
                    </select>
                    <select
                        value={selectedCategory || ''}
                        onChange={(e) => setSelectedCategory(e.target.value || null)}
                        className="bg-white border border-sky-100 text-slate-900 px-3 py-2 rounded-xl text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-xs font-medium"
                    >
                        <option value="">All Categories</option>
                        {categories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
            </PageHeader>

            {/* Sources Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-12">
                {loading ? (
                    <div className="col-span-full text-center py-20 text-slate-500 animate-pulse font-medium">
                        Loading sources…
                    </div>
                ) : filteredSources.length === 0 ? (
                    <div className="col-span-full text-center py-16 text-slate-500 border border-dashed border-slate-200 rounded-xl">
                        No sources match these filters.
                    </div>
                ) : filteredSources.map((source, index) => {
                    const health = getHealthBadge(source.status);
                    const perm = getPermissionBadge(source.permissionOutcome, source.rules);

                    return (
                        <div key={index} className="metric-card flex flex-col justify-between group">
                            <div>
                                <div className="flex justify-between items-start mb-3">
                                    <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-xl text-[#1E3A8A] group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                                        {source.category === 'Government' ? <Shield className="w-5 h-5" /> : <Globe className="w-5 h-5" />}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <a
                                            href={source.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-[#1E3A8A] transition-colors"
                                            title="Visit Source Website"
                                        >
                                            <ExternalLink className="w-4 h-4" />
                                        </a>
                                        <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${health.bg} border ${health.border} ${health.text} text-[10px] font-bold`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${health.dot}`}></span>
                                            {health.label}
                                        </span>
                                    </div>
                                </div>

                                <h3 className="text-base font-semibold text-slate-900 mb-1.5 group-hover:text-[#1E3A8A] transition-colors truncate" title={source.name}>
                                    {source.name}
                                </h3>
                                {(source.disabledReason || source.health?.lastError) && (
                                    <p className="text-xs text-slate-600 break-words">{source.disabledReason || source.health?.lastError}</p>
                                )}
                            </div>

                            <div className="flex flex-col gap-2 mt-4 pt-3 border-t border-[#E2E8F0]">
                                <div className="flex justify-between items-center text-xs text-slate-500">
                                    <span className="font-mono text-[11px]">{source.type}</span>
                                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-700 font-medium text-[10px]">
                                        {source.category}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center pt-1 text-[10px]">
                                    <span className="text-slate-500">Content use:</span>
                                    <span className={`px-1.5 py-0.2 rounded border font-semibold ${perm.color}`}>
                                        {perm.label}
                                    </span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default Sources;
