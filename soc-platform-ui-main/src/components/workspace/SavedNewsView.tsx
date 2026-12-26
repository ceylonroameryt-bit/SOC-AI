import React, { useState, useMemo } from 'react';
import {
    Bookmark,
    Search,
    Download,
    Trash2,
    ArrowRight,
} from 'lucide-react';
import type { IntelligenceRecord } from './ReportDetailPanel';
import StoryCard from './StoryCard';

interface SavedNewsViewProps {
    savedRecordsMap: Record<string, IntelligenceRecord>;
    onRemoveSaved: (record: IntelligenceRecord) => void;
    onClearAllSaved: () => void;
    onSelectRecord: (record: IntelligenceRecord) => void;
    onSwitchToGlobalNews: () => void;
}

export const SavedNewsView: React.FC<SavedNewsViewProps> = ({
    savedRecordsMap,
    onRemoveSaved,
    onClearAllSaved,
    onSelectRecord,
    onSwitchToGlobalNews,
}) => {
    const [searchQuery, setSearchQuery] = useState('');
    const savedList = useMemo(() => Object.values(savedRecordsMap), [savedRecordsMap]);

    const filteredSaved = useMemo(() => {
        if (!searchQuery.trim()) return savedList;
        const q = searchQuery.toLowerCase().trim();
        return savedList.filter((r) => {
            const titleMatch = (r.title || '').toLowerCase().includes(q);
            const sourceMatch = (r.source || '').toLowerCase().includes(q);
            const summaryMatch = (r.contentSnippet || r.content || '').toLowerCase().includes(q);
            return titleMatch || sourceMatch || summaryMatch;
        });
    }, [savedList, searchQuery]);

    const handleExportJson = () => {
        try {
            const blob = new Blob([JSON.stringify(savedList, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `no-entry-saved-intelligence-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Failed to export saved records:', err);
        }
    };

    return (
        <div className="flex flex-col space-y-5 w-full">
            {/* Header / Stats Bar */}
            <div className="bg-white rounded-xl border border-[#E2EAF3] p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#2563EB] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                        <Bookmark className="w-5 h-5 fill-current" />
                    </div>
                    <div>
                        <h2 className="text-base font-bold text-[#14263F]">Saved articles</h2>
                        <span className="text-xs text-[#586C86]">
                            {savedList.length} {savedList.length === 1 ? 'article' : 'articles'} saved on this device
                        </span>
                    </div>
                </div>

                {/* Actions & Search */}
                <div className="flex items-center gap-2.5 flex-wrap">
                    {/* Search */}
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#586C86] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter saved articles…"
                            className="pl-8 pr-3 py-1.5 bg-[#F8FAFC] border border-[#E2EAF3] focus:border-[#2563EB] focus:bg-white rounded-lg text-xs text-[#14263F] outline-none"
                        />
                    </div>

                    {/* Export All */}
                    {savedList.length > 0 && (
                        <button
                            type="button"
                            onClick={handleExportJson}
                            className="px-3 py-1.5 rounded-lg border border-[#E2EAF3] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#14263F] inline-flex items-center gap-1.5 transition-colors"
                            title="Export saved articles to JSON"
                        >
                            <Download className="w-3.5 h-3.5 text-[#586C86]" />
                            <span>Export All</span>
                        </button>
                    )}

                    {/* Clear All */}
                    {savedList.length > 0 && (
                        <button
                            type="button"
                            onClick={onClearAllSaved}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 inline-flex items-center gap-1 transition-colors"
                            title="Clear all saved articles"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Clear</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Empty State */}
            {savedList.length === 0 && (
                <div className="bg-white rounded-xl border border-[#E2EAF3] p-12 text-center text-[#14263F]">
                    <div className="w-12 h-12 rounded-full bg-[#F4F7FB] border border-[#E2EAF3] text-[#586C86] flex items-center justify-center mx-auto mb-3">
                        <Bookmark className="w-6 h-6 text-[#586C86]" />
                    </div>
                    <h3 className="text-base font-bold">No saved articles yet</h3>
                    <p className="text-xs text-[#586C86] mt-1 max-w-sm mx-auto">
                        Press Save next to an article and it will appear here.
                    </p>
                    <button
                        type="button"
                        onClick={onSwitchToGlobalNews}
                        className="mt-4 px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors inline-flex items-center gap-1.5"
                    >
                        <span>Go to news</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* List of Saved Articles */}
            {savedList.length > 0 && (
                <ul className="grid md:grid-cols-2 gap-4">
                    {filteredSaved.map((r, i) => (
                        <StoryCard key={r.link || r.title} record={r} category={r.intelCategory || ''} second={i % 2 === 1} isSaved onSave={() => onRemoveSaved(r)} onOpen={() => onSelectRecord(r)} />
                    ))}
                </ul>
            )}
        </div>
    );
};

export default SavedNewsView;
