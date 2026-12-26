import React, { useState, useRef, useEffect } from 'react';
import { Search, Calendar, FileDown, Menu, Eye, AlertOctagon } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { API_BASE } from '../../config/api';
import { useAccessibility } from '../../context/AccessibilityContext';

interface TopBarProps {
    onMenuToggle?: () => void;
    isDemoEnabled?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({ onMenuToggle, isDemoEnabled }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { setIsModalOpen } = useAccessibility();

    const [searchQuery, setSearchQuery] = useState('');
    const [timeRange, setTimeRange] = useState('all');
    const [downloading, setDownloading] = useState(false);

    const searchInputRef = useRef<HTMLInputElement>(null);

    // Keyboard shortcut: Ctrl+K or Cmd+K to focus search input
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Sync time range from URL parameters if present
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const urlTime = params.get('time') || params.get('range');
        if (urlTime && ['24h', '7d', '30d', 'all'].includes(urlTime)) {
            setTimeRange(urlTime);
        } else {
            setTimeRange('all');
        }
    }, [location.search]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const q = searchQuery.trim();
        if (!q) return;

        // Route IOC identifiers directly to Enrichment, otherwise search Archives or Intelligence
        if (
            q.toLowerCase().startsWith('cve-') ||
            /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(q) ||
            /^[a-fA-F0-9]{32,64}$/.test(q)
        ) {
            navigate(`/enrich?ioc=${encodeURIComponent(q)}`);
        } else {
            navigate(`/intelligence?q=${encodeURIComponent(q)}`);
        }
    };

    const handleTimeRangeChange = (val: string) => {
        setTimeRange(val);
        // Dispatch time range to current page searchParams (using canonical 'time' and fallback 'range')
        const params = new URLSearchParams(location.search);
        params.set('time', val);
        params.set('range', val);
        navigate({ search: params.toString() }, { replace: true });
    };

    const handleQuickExport = async () => {
        setDownloading(true);
        try {
            const res = await fetch(`${API_BASE}/api/reports/daily`);
            if (!res.ok) throw new Error('Report generation failed');
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `no-entry-daily-report-${new Date().toISOString().split('T')[0]}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Download report error:', err);
        } finally {
            setDownloading(false);
        }
    };

    return (
        <header className="h-16 bg-[#F3F9FF] border-b border-sky-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 shadow-xs">
            {/* Mobile Hamburger & Global Search */}
            <div className="flex items-center gap-3 flex-1 max-w-xl">
                {onMenuToggle && (
                    <button
                        onClick={onMenuToggle}
                        className="lg:hidden w-11 h-11 flex-shrink-0 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-sky-50 rounded-lg focus:outline-none"
                        aria-label="Open menu"
                        aria-haspopup="dialog"
                    >
                        <Menu className="w-5 h-5" />
                    </button>
                )}

                <form onSubmit={handleSearchSubmit} className="relative w-full">
                    <Search className="w-4 h-4 text-blue-700 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                        ref={searchInputRef}
                        type="text"
                        placeholder="Search reports, indicators or CVEs"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-14 py-2 bg-white border border-sky-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl text-xs text-slate-900 placeholder-slate-400 outline-none transition-all"
                        aria-label="Search reports, actors, indicators, or keywords"
                    />
                    {searchQuery ? (
                        <button
                            type="button"
                            onClick={() => { setSearchQuery(''); navigate('/intelligence'); }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-900 rounded"
                            title="Clear search"
                            aria-label="Clear search query"
                        >
                            <span className="text-xs font-semibold">✕</span>
                        </button>
                    ) : (
                        <kbd className="hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-500 bg-sky-50 border border-sky-100 rounded">
                            Ctrl+K
                        </kbd>
                    )}
                </form>
            </div>

            {/* Right Controls: Time Range, Quick Export & User Menu */}
            <div className="flex items-center gap-2.5">
                {isDemoEnabled && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-50 border border-sky-200 px-2 py-0.5 rounded">
                        <AlertOctagon className="w-3 h-3 text-blue-700" />
                        <span>DEMO DATA</span>
                    </span>
                )}
                {/* Time Range Selector */}
                <div className="hidden md:flex items-center gap-1.5 bg-white border border-sky-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-900">
                    <Calendar className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                    <select
                        value={timeRange}
                        onChange={(e) => handleTimeRangeChange(e.target.value)}
                        className="bg-transparent text-xs text-slate-900 font-medium outline-none cursor-pointer pr-1"
                        aria-label="Filter intelligence by time range"
                    >
                        <option value="24h" className="bg-white text-slate-900">Last 24 Hours</option>
                        <option value="7d" className="bg-white text-slate-900">Last 7 Days</option>
                        <option value="30d" className="bg-white text-slate-900">Last 30 Days</option>
                        <option value="all" className="bg-white text-slate-900">All Time</option>
                    </select>
                </div>

                {/* Quick PDF Report Download */}
                <button
                    onClick={handleQuickExport}
                    disabled={downloading}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-sky-200 bg-white hover:bg-[#F3F9FF] hover:border-sky-200 text-slate-900 transition-colors focus:outline-none focus:ring-1 focus:ring-blue-500"
                    title="Download daily PDF sitrep report"
                >
                    <FileDown className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                    <span>{downloading ? 'Exporting...' : 'Daily Report'}</span>
                </button>

                <button
                    onClick={() => setIsModalOpen(true)}
                    className="w-11 h-11 flex items-center justify-center text-slate-600 hover:text-blue-700 hover:bg-sky-50 rounded-xl"
                    aria-label="Accessibility settings"
                    title="Accessibility settings"
                >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                </button>
            </div>
        </header>
    );
};

export default TopBar;
