import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';
import CopyButton from '../components/ui/CopyButton';
import RuleLibrary from './RuleLibrary';
import { buildStix } from '../utils/blocklist';
import { saveCsv, saveFile } from '../utils/download';
import { findIndicators, type Indicator } from '../utils/indicators';

type Queries = { splunk: string; kql: string; elastic: string; sigma: string };
type Reputation = {
    virustotal?: { maliciousEngines?: number; totalEngines?: number; country?: string; asnOwner?: string; vtLink?: string; error?: string } | null;
    abuseipdb?: { abuseConfidenceScore?: number; totalReports?: number; isp?: string; abuseLink?: string; error?: string } | null;
    enrichment?: { epssScore?: number | null; isKEV?: boolean; nvdLink?: string; error?: string } | null;
};
type Ip = { address: string; port: number | null; threat: string; country: string | null; network: string | null; lastSeen: string | null; source: string };

const EXAMPLE = 'Blocked outbound to 8.8.8.8 from finance laptop, lookup for malicious.example.com. File 5e884898da28047151d0e56f8dc62927 dropped. Scanner flagged CVE-2021-44228.';
const SYSTEMS = [
    { key: 'splunk', label: 'Splunk' },
    { key: 'kql', label: 'Microsoft Sentinel' },
    { key: 'elastic', label: 'Elastic' },
] as const;
const getJson = (path: string, signal?: AbortSignal) => fetch(`${API_BASE}${path}`, { signal }).then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); });

const Finding = ({ name, text, link }: { name: string; text: string; link?: string }) => (
    <li className="py-2 text-sm text-slate-700"><strong className="font-semibold text-slate-900">{name}: </strong>{text} {link && <a href={link} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">Open {name}</a>}</li>
);

/** Looked up only on request: the indicator is sent to VirusTotal or AbuseIPDB when keys are set. */
const ReputationCheck = ({ item }: { item: Indicator }) => {
    const [state, setState] = useState<'idle' | 'busy' | 'failed' | Reputation>('idle');
    const check = () => {
        setState('busy');
        getJson(`/api/enrich/${item.type}/${encodeURIComponent(item.value)}`).then(setState).catch(() => setState('failed'));
    };
    if (typeof state === 'string') return (
        <div>
            <button type="button" onClick={check} disabled={state === 'busy'} className="btn-outline max-w-full"><span className="truncate">{state === 'busy' ? 'Checking…' : `Check reputation of ${item.value}`}</span></button>
            {state === 'failed' && <p role="alert" className="text-sm text-slate-700 mt-2">The check did not work. Try again in a minute.</p>}
        </div>
    );
    const { virustotal: vt, abuseipdb: ab, enrichment: cve } = state;
    return (
        <ul aria-live="polite" className="divide-y divide-sky-100 border-y border-sky-100">
            {vt && <Finding name="VirusTotal" link={vt.vtLink} text={vt.error || vt.totalEngines == null ? 'not checked, this needs an API key.' : `${vt.maliciousEngines} of ${vt.totalEngines} engines call it malicious.${vt.asnOwner ? ` Network: ${vt.asnOwner}.` : ''}`} />}
            {ab && <Finding name="AbuseIPDB" link={ab.abuseLink} text={ab.error || ab.abuseConfidenceScore == null ? 'not checked, this needs an API key.' : `${ab.abuseConfidenceScore}% abuse confidence from ${ab.totalReports} reports.`} />}
            {cve && <Finding name="NVD" link={cve.nvdLink} text={`${cve.isKEV ? 'On the CISA exploited list. ' : ''}${typeof cve.epssScore === 'number' ? `${(cve.epssScore * 100).toFixed(1)}% chance of attack in the next 30 days (EPSS).` : 'No EPSS estimate available.'}`} />}
            {!vt && !ab && !cve && <li className="py-2 text-sm text-slate-700">No reputation source returned anything.</li>}
        </ul>
    );
};

const Searches = ({ item }: { item: Indicator }) => {
    const [queries, setQueries] = useState<Queries | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const ctrl = new AbortController();
        getJson(`/api/enrich/queries/${encodeURIComponent(item.value)}?type=${item.type}`, ctrl.signal)
            .then(d => setQueries(d.queries)).catch(e => { if (e.name !== 'AbortError') setFailed(true); });
        return () => ctrl.abort();
    }, [item]);
    if (failed) return <p role="alert" className="text-sm">The searches could not be made. Reload the page to try again.</p>;
    if (!queries) return <p role="status" className="text-sm">Writing the searches…</p>;
    const code = 'mt-2 p-3 rounded-lg bg-[#172554] text-white text-xs leading-relaxed font-mono whitespace-pre-wrap break-words';
    const copy = 'inline-flex items-center min-h-11 px-4 rounded-lg border border-blue-300 text-sm font-semibold text-white hover:bg-blue-800';
    return (
        <>
            {SYSTEMS.map(s => (
                <section key={s.key} aria-label={s.label}>
                    <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-semibold !text-white">{s.label}</h3>
                        <CopyButton label="Copy" about={`${s.label} search`} getText={() => queries[s.key]} className={copy} />
                    </div>
                    <pre className={code}>{queries[s.key]}</pre>
                </section>
            ))}
            <details>
                <summary className="cursor-pointer min-h-11 flex items-center text-sm font-semibold underline">Show as a Sigma rule</summary>
                <CopyButton label="Copy" about="Sigma rule" getText={() => queries.sigma} className={copy} />
                <pre className={code}>{queries.sigma}</pre>
            </details>
        </>
    );
};

const IpDownloads = () => {
    const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
    const download = (save: (items: Ip[]) => void) => {
        setState('busy');
        getJson('/api/updates/ips').then(d => { if (!d.items.length) throw new Error('empty list'); save(d.items); setState('idle'); }).catch(() => setState('failed'));
    };
    return (
        <section aria-label="Malicious IP list" className="border-t border-sky-200 pt-5 flex flex-wrap items-center justify-between gap-4">
            <div>
                <h2 className="text-base font-semibold text-slate-900">Malicious IP list</h2>
                <p className="text-sm text-slate-600 mt-1">Load the current list into your firewall or SIEM. <Link to="/updates?tab=ips" className="text-blue-700 underline">See the list first</Link></p>
                <p role="status" className="text-sm text-slate-700">{state === 'busy' ? 'Preparing the file…' : state === 'failed' ? 'The list could not be loaded. Try again in a minute.' : ''}</p>
            </div>
            <div className="flex flex-wrap gap-2">
                <button type="button" disabled={state === 'busy'} onClick={() => download(items => saveCsv('malicious-ips', ['Address', 'Port', 'Threat', 'Country', 'Network', 'Last seen', 'Source'], items.map(i => [i.address, i.port, i.threat, i.country, i.network, i.lastSeen, i.source])))} className="btn-outline">Download CSV</button>
                <button type="button" disabled={state === 'busy'} onClick={() => download(items => saveFile('malicious-ips.stix.json', JSON.stringify(buildStix(items), null, 1), 'application/json'))} className="btn-outline">Download STIX 2.1</button>
            </div>
        </section>
    );
};

const Investigate = ({ initialText, rule }: { initialText: string; rule: string }) => {
    const [text, setText] = useState(initialText);
    const [picked, setPicked] = useState('');
    const { hash } = useLocation();
    const found = useMemo(() => findIndicators(text), [text]);
    const selected = found.find(i => i.value === picked) ?? found[0];

    useEffect(() => { if (hash === '#rules') document.getElementById('rules')?.scrollIntoView(); }, [hash]);

    return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
            <PageHeader title="Investigate" note="Paste an alert, an email or a list. TacticLens picks out the indicators and writes the searches." />

            <div className="panel overflow-hidden grid lg:grid-cols-[46fr_54fr]">
                <div className="p-4 lg:p-5 space-y-4 min-w-0">
                    <label className="block text-base font-semibold text-slate-900">
                        Text to check
                        <textarea value={text} onChange={e => setText(e.target.value)} rows={5} maxLength={20000} placeholder="Paste text with IP addresses, domains, file hashes or CVEs" className="field block w-full h-auto mt-2 py-2 font-normal leading-relaxed" />
                    </label>
                    {text.trim() ? (
                        <section aria-label="Indicators found">
                            <h2 role="status" className="text-base font-semibold text-slate-900 mb-2">{found.length} {found.length === 1 ? 'indicator' : 'indicators'} found</h2>
                            {found.length === 0 && <p className="text-sm text-slate-700">There is no IP address, domain, file hash or CVE in this text. <Link to={`/intelligence?q=${encodeURIComponent(text.trim().slice(0, 80))}`} className="text-blue-700 underline">Search the news for it</Link></p>}
                            <ul className="space-y-1.5 max-h-80 overflow-y-auto p-1 -m-1">
                                {found.map(i => (
                                    <li key={i.value}>
                                        <button type="button" aria-pressed={i === selected} onClick={() => setPicked(i.value)}
                                            className={`w-full min-h-11 px-3 py-2 flex items-center justify-between gap-3 text-left rounded-lg border ${i === selected ? 'bg-blue-50 border-blue-700' : 'bg-white border-sky-200 hover:bg-sky-50'}`}>
                                            <span className="text-sm font-semibold text-slate-900 break-all">{i.value}</span><span className="text-xs text-slate-600 flex-shrink-0">{i.label}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : <button type="button" onClick={() => setText(EXAMPLE)} className="btn-outline">Try an example</button>}
                    {selected && <ReputationCheck key={selected.value} item={selected} />}
                </div>
                <div className="bg-blue-900 text-white p-4 lg:p-5 space-y-5 min-w-0">
                    <h2 className="text-base font-semibold !text-white break-all">{selected ? `Searches for ${selected.value}` : 'Searches'}</h2>
                    {selected ? <Searches key={selected.value} item={selected} /> : <p className="text-sm text-blue-100">Ready-made searches for Splunk, Microsoft Sentinel and Elastic appear here when the text contains an indicator.</p>}
                </div>
            </div>

            <RuleLibrary initialSearch={rule} />
            <IpDownloads />
        </div>
    );
};

export default function Enrichment() {
    const [params] = useSearchParams();
    const ioc = params.get('ioc') || '';
    const rule = params.get('rule') || '';
    return <Investigate key={`${ioc}|${rule}`} initialText={ioc} rule={rule} />;
}
