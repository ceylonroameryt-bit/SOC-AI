import React, { useEffect, useState } from 'react';
import { Radio, Clock, AlertOctagon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { API_BASE } from '../../config/api';

export const CollectionStatusBar: React.FC = () => {
    const [statusData, setStatusData] = useState<{
        lastCollection: string | null;
        degradedCount: number;
        failedCount: number;
        healthyCount: number;
        totalConfigured: number;
        isStale: boolean;
        isDemoEnabled: boolean;
    }>({
        lastCollection: null,
        degradedCount: 0,
        failedCount: 0,
        healthyCount: 0,
        totalConfigured: 0,
        isStale: false,
        isDemoEnabled: false,
    });

    useEffect(() => {
        const load = () => fetch(`${API_BASE}/api/dashboard/snapshot`)
            .then(res => (res.ok ? res.json() : null))
            .then(snapshot => {
                if (snapshot) {
                    setStatusData({
                        lastCollection: snapshot.lastSuccessfulIngestion || null,
                        degradedCount: snapshot.sources?.degraded || 0,
                        failedCount: snapshot.sources?.failed || 0,
                        healthyCount: snapshot.sources?.healthy || 0,
                        totalConfigured: snapshot.sources?.enabled || 0,
                        isStale: Boolean(snapshot.isStale),
                        isDemoEnabled: Boolean(snapshot.environment?.isDemoEnabled),
                    });
                }
            })
            .catch(() => {});
        load();
        const timer = setInterval(load, 5 * 60 * 1000);
        return () => clearInterval(timer);
    }, []);

    if (!statusData.lastCollection) return null;

    const warningCount = statusData.degradedCount + statusData.failedCount;

    return (
        <footer
            aria-label="Collection Telemetry Status Bar"
            className="h-8 bg-[#F3F9FF] border-t border-sky-100 px-4 lg:px-6 flex items-center justify-between whitespace-nowrap overflow-hidden text-[11px] text-slate-500 font-sans flex-shrink-0 select-none z-10"
        >
            {/* Left: Last Collection & Freshness */}
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-slate-500" aria-hidden="true" />
                    <span>
                        <span className="hidden sm:inline">Last collection:</span>{' '}
                        <strong className="text-slate-900 font-medium font-mono">
                            {statusData.lastCollection
                                ? new Date(statusData.lastCollection).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
                                : 'none yet'}
                        </strong>
                    </span>
                </div>

                {statusData.isStale && (
                    <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded font-medium text-[10px]">
                        Snapshot Cached
                    </span>
                )}
            </div>

            {/* Right: Measured Source Health & Link */}
            <div className="flex items-center gap-4">
                {statusData.isDemoEnabled && (
                    <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded font-mono text-[10px] font-semibold flex items-center gap-1">
                        <AlertOctagon className="w-3 h-3 text-amber-700" />
                        <span>Simulated Data Enabled</span>
                    </span>
                )}

                <Link
                    to="/sources"
                    className="flex items-center gap-1.5 text-slate-500 hover:text-amber-700 transition-colors group"
                    title="View detailed Feed Health metrics"
                >
                    <Radio className="w-3 h-3 text-amber-700" aria-hidden="true" />
                    <span>
                        Feeds:{' '}
                        <span className="font-semibold text-slate-900">
                            {statusData.healthyCount}/{statusData.totalConfigured} Healthy
                        </span>
                    </span>

                    {warningCount > 0 && (
                        <span className="hidden sm:inline ml-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            {warningCount} attention
                        </span>
                    )}
                </Link>
            </div>
        </footer>
    );
};

export default CollectionStatusBar;
