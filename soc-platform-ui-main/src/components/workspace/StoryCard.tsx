import { Bookmark, ExternalLink } from 'lucide-react';
import CopyButton from '../ui/CopyButton';
import Impact, { impactLines } from './Impact';
import type { IntelligenceRecord } from './ReportDetailPanel';
import SeverityBadge from './SeverityBadge';
import StoryArt from './StoryArt';
import { plainText } from '../../utils/summary';

export type StoryProps = { record: IntelligenceRecord; isSaved: boolean; onSave: () => void; onOpen: () => void };

const when = (d: string) => d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'No date';

/** The facts worth pasting into a ticket or chat. */
// eslint-disable-next-line react-refresh/only-export-components
export const storyText = (r: IntelligenceRecord, facts: [string, string][] = []) => [
    r.title,
    r.severity && `Severity: ${r.severity}`,
    ...(r.impact ? impactLines(r.impact).map(([label, value]) => `${label}: ${value}`) : []),
    r.cves?.length && `CVEs: ${r.cves.join(', ')}`,
    ...(facts.length ? facts.map(([label, value]) => `${label}: ${value}`) : [r.exploited && 'Reported as used in attacks']),
    `Source: ${r.source}, ${when(r.pubDate)}`,
    r.link,
].filter(Boolean).join('\n');

/** Picture card for one story. The title button covers the whole card, so a press anywhere opens it. */
export default function StoryCard({ record: r, category, second = false, wide = false, isSaved, onSave, onOpen }: StoryProps & { category: string; second?: boolean; wide?: boolean }) {
    return (
        <li className={`panel relative overflow-hidden flex flex-col min-w-0 hover:border-blue-400 ${wide ? 'sm:flex-row' : ''}`}>
            <StoryArt category={category} title={r.title} second={second} className={wide ? 'h-32 sm:h-auto sm:w-2/5 flex-shrink-0' : 'h-32'} />
            <div className="p-4 flex flex-col flex-1 min-w-0">
                <h3><button type="button" onClick={onOpen} className="text-left text-base font-semibold text-slate-900 hover:underline leading-snug break-words after:absolute after:inset-0">{r.title}</button></h3>
                <p className="text-sm text-slate-600 mt-1.5 line-clamp-2 break-words">{plainText(r.contentSnippet) || 'No summary from this source. Open the story to read it.'}</p>
                {r.impact && <div className="mt-3"><Impact impact={r.impact} /></div>}
                <div className="flex items-center gap-3 mt-auto pt-3">
                    <SeverityBadge severity={r.severity} />
                    <p className="flex-1 min-w-0 text-xs text-slate-600 break-words">{r.source}<br />{when(r.pubDate)}</p>
                </div>
                <div className="relative z-10 flex items-center gap-1 mt-3 pt-3 border-t border-sky-100">
                    <CopyButton label="Copy details" about={r.title} getText={() => storyText(r)} />
                    <a href={r.link} target="_blank" rel="noopener noreferrer" aria-label={`Open original article: ${r.title}`} title="Open original article" className="w-11 h-11 ml-auto flex items-center justify-center rounded-lg text-blue-700 hover:bg-sky-50">
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                    <button type="button" onClick={onSave} aria-pressed={isSaved} aria-label={`Save: ${r.title}`} title={isSaved ? 'Saved' : 'Save'} className="w-11 h-11 flex items-center justify-center rounded-lg text-blue-700 hover:bg-sky-50">
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
                    </button>
                </div>
            </div>
        </li>
    );
}
