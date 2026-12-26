import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, X } from 'lucide-react';
import CopyButton from '../ui/CopyButton';
import Impact, { type ImpactFacts } from './Impact';
import SeverityBadge from './SeverityBadge';
import { storyText } from './StoryCard';
import { shortSummary } from '../../utils/summary';

export interface IntelligenceRecord {
    id?: string;
    title: string;
    link: string;
    source: string;
    pubDate: string;
    severity?: string;
    category?: string;
    sourceCategory?: string;
    section?: 'news' | 'advisories' | 'victims' | 'research';
    victim?: { group: string; name: string };
    // New taxonomy fields
    intelCategory?: string;
    intelCategoryDisplay?: string;
    secondaryTopics?: string[];
    classificationMethod?: string;
    classificationConfidence?: number | null;
    classificationReason?: string;
    taxonomyVersion?: string;
    evidenceStatus?: 'verified' | 'unverified-claim' | 'advisory' | 'unassessed';
    /** From the server: flaws named, reported use in attacks, and the group of reports about the same event. */
    cves?: string[];
    exploited?: boolean;
    impact?: ImpactFacts | null;
    fix?: 'available' | 'pending' | null;
    score?: number | null;
    kevDateAdded?: string;
    kevDueDate?: string | null;
    kevAction?: string | null;
    story?: string;
    isRepeat?: boolean;
    contentSnippet?: string;
    content?: string;
    ingestedAt?: string;
    fetchedAt?: string;
    freshness?: string;
    ioc?: {
        ip_addresses?: string[];
        domains?: string[];
        cves?: string[];
        sha256?: string;
    };
    mitreTechniques?: Array<{
        id: string;
        name: string;
        inferred?: boolean;
        evidence?: string;
    }>;
    suggestedActions?: string[];
}

interface ReportDetailPanelProps {
    record: IntelligenceRecord;
    others: IntelligenceRecord[];
    isSaved?: boolean;
    onSave?: () => void;
    /** Extra label and value rows, such as whether a fix is out. */
    facts?: [string, string][];
    onClose: () => void;
}

const siteOf = (link: string) => { try { return new URL(link).hostname.replace(/^www\./, ''); } catch { return ''; } };
const dateOf = (d: string) => d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No date given';

/** One article: a short summary in the publisher's words, then the way to the original. */
export default function ReportDetailPanel({ record: r, others, isSaved, onSave, facts = [], onClose }: ReportDetailPanelProps) {
    const closeButton = useRef<HTMLButtonElement>(null);
    useEffect(() => { closeButton.current?.focus(); }, []);
    const summary = shortSummary(r.title, r.contentSnippet);
    const cves = r.cves || [];

    return (
        <div id="report-detail-panel" className="flex flex-col h-full overflow-y-auto">
            <div className="flex items-center justify-between gap-3 pl-5 pr-3 py-2 border-b border-sky-100 sticky top-0 bg-white">
                {r.severity ? <SeverityBadge severity={r.severity} /> : <span />}
                <button ref={closeButton} type="button" onClick={onClose} aria-label="Close article" className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-600 hover:bg-sky-50">
                    <X className="w-5 h-5" aria-hidden="true" />
                </button>
            </div>

            <div className="p-5 space-y-6">
                <div>
                    <h2 className="text-xl font-bold text-slate-900 leading-snug break-words">{r.title}</h2>
                    <p className="text-sm text-slate-600 mt-2">{r.source}, {dateOf(r.pubDate)}</p>
                </div>

                <section aria-label="Summary">
                    <h3 className="text-sm font-semibold text-slate-900">Summary</h3>
                    <p className="text-base text-slate-700 leading-relaxed mt-1 break-words">{summary || 'This source gives no summary. Open the original to read the story.'}</p>
                    {r.victim && <p className="text-sm text-slate-600 mt-2">This is a claim by the {r.victim.group} gang. It is not confirmed.</p>}
                    {r.exploited && <p className="text-sm font-semibold text-slate-900 mt-2">Reported as used in attacks.</p>}
                </section>

                {r.impact && (
                    <section aria-label="Who and what is affected" className="bg-blue-50 rounded-xl p-4">
                        <h3 className="text-sm font-semibold text-slate-900 mb-2">Who and what is affected</h3>
                        <Impact impact={r.impact} full />
                        <p className="text-xs text-slate-600 mt-3">Read automatically from the title and summary. Check the original before you act.</p>
                    </section>
                )}

                {facts.length > 0 && (
                    <section aria-label="What to do">
                        <h3 className="text-sm font-semibold text-slate-900">What to do</h3>
                        <dl className="mt-2 divide-y divide-sky-100 border-y border-sky-100 text-sm">
                            {facts.map(([label, value]) => (
                                <div key={label} className="flex gap-4 py-2.5">
                                    <dt className="w-32 flex-shrink-0 text-slate-600">{label}</dt>
                                    <dd className="min-w-0 break-words font-semibold text-slate-900">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                )}

                <section aria-label="Original source">
                    <a href={r.link} target="_blank" rel="noopener noreferrer" className="btn-primary w-full inline-flex items-center justify-center gap-2">
                        Read the original on {siteOf(r.link) || r.source}
                        <ExternalLink className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        <span className="sr-only">(opens in a new tab)</span>
                    </a>
                    <div className="flex flex-wrap gap-2 mt-3">
                        <CopyButton label="Copy details" getText={() => storyText(r, facts)} />
                        <CopyButton label="Copy link" getText={() => r.link} />
                        {onSave && <button type="button" onClick={onSave} aria-pressed={isSaved} className="btn-outline">{isSaved ? 'Saved' : 'Save for later'}</button>}
                    </div>
                </section>

                {others.length > 0 && (
                    <section aria-label="Similar reports from other sites">
                        <h3 className="text-sm font-semibold text-slate-900">Similar reports from other sites</h3>
                        <ul className="mt-1 divide-y divide-sky-100">
                            {others.map(o => (
                                <li key={o.link}>
                                    <a href={o.link} target="_blank" rel="noopener noreferrer" className="block py-3 group text-blue-700">
                                        <span className="block text-sm font-semibold group-hover:underline">{o.source}<ExternalLink className="inline w-3.5 h-3.5 ml-1.5" aria-hidden="true" /></span>
                                        <span className="block text-sm text-slate-600 break-words">{o.title}</span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {cves.length > 0 && (
                    <section aria-label="Flaws named">
                        <h3 className="text-sm font-semibold text-slate-900">Flaws named in this story</h3>
                        <p className="mt-1 flex flex-wrap gap-x-4">
                            {cves.slice(0, 6).map(c => <Link key={c} to={`/investigate?ioc=${c}`} className="inline-flex items-center min-h-11 text-sm font-medium text-blue-700 underline">{c}</Link>)}
                            {cves.length > 6 && <span className="inline-flex items-center min-h-11 text-sm text-slate-600">and {cves.length - 6} more</span>}
                        </p>
                        <CopyButton label={`Copy ${cves.length === 1 ? 'CVE number' : `${cves.length} CVE numbers`}`} getText={() => cves.join('\n')} />
                    </section>
                )}
            </div>
        </div>
    );
}
