import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import CopyButton from '../components/ui/CopyButton';
import PageHeader from '../components/layout/PageHeader';
import { saveFile } from '../utils/download';
import {
    addCase, appendEntry, caseId, createEntry, DEADLINES, deleteCase, exportCase, finalHash, loadCases, parseCase, sha256, timeLeft, verifyCase
} from '../utils/caseFile';
import type { CaseEntry, CaseFile } from '../utils/caseFile';
import { logClock, SYSTEMS } from '../utils/logSources';

const ENTRY_LABELS = { report: 'Report saved', incident: 'Case started', note: 'Note', evidence: 'Evidence file', aware: 'Became aware', logs: 'Attack start and systems' };
const when = (d: string | number) => new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

const message = (err: unknown) => err instanceof Error ? err.message : 'Something went wrong.';

const readCases = () => {
    try {
        return { cases: loadCases(), error: '' };
    } catch (err) {
        return { cases: [] as CaseFile[], error: message(err) };
    }
};

const entryText = ({ type, data }: CaseEntry) => {
    switch (type) {
        case 'report': return `${data.title} (${data.source}, published ${when(data.pubDate)})`;
        case 'incident': return data.title;
        case 'logs': return `Started ${when(data.startedAt)}. Systems: ${data.systems}`;
        case 'evidence': return `${data.name}, ${data.size} bytes, SHA-256 ${data.sha256}`;
        case 'aware': return when(data.awareAt);
        default: return data.text;
    }
};

const Cases = () => {
    const [initial] = useState(readCases);
    const [cases, setCases] = useState(initial.cases);
    const [error, setError] = useState(initial.error);
    const [intact, setIntact] = useState<Record<string, boolean>>({});
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState('');
    const [aware, setAware] = useState('');
    const [incident, setIncident] = useState('');
    const [started, setStarted] = useState('');
    // null until changed, so the saved choice shows
    const [ticked, setTicked] = useState<string[] | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const [params, setParams] = useSearchParams();

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        let current = true;
        Promise.all(cases.map(async c => [finalHash(c), await verifyCase(c)] as const))
            .then(results => { if (current) setIntact(Object.fromEntries(results)); })
            .catch(err => { if (current) setError(message(err)); });
        return () => { current = false; };
    }, [cases]);

    const selected = cases.find(c => caseId(c) === params.get('id')) ?? cases[0];

    const run = async (action: () => Promise<void> | void) => {
        setBusy(true);
        setError('');
        try {
            await action();
            setCases(loadCases());
        } catch (err) {
            setError(message(err));
        } finally {
            setBusy(false);
        }
    };

    const select = (id: string) => {
        setNote('');
        setAware('');
        setStarted('');
        setTicked(null);
        setParams({ id });
    };

    const importFile = (file: File) => run(async () => {
        const imported = parseCase(await file.text());
        if (!await verifyCase(imported)) throw new Error('Not imported: this case file was changed after it was exported.');
        addCase(imported);
        select(caseId(imported));
    });

    const startCase = (e: FormEvent) => {
        e.preventDefault();
        run(async () => {
            const file = [await createEntry('incident', { title: incident.trim() })];
            addCase(file);
            setIncident('');
            select(caseId(file));
        });
    };

    const addEvidence = (file: File) => run(async () => {
        // shortcut: reads the whole file into memory, use a streaming hash when evidence reaches about 1 GB (disk images)
        const hash = await sha256(await file.arrayBuffer());
        await appendEntry(caseId(selected), 'evidence', { name: file.name, size: String(file.size), sha256: hash });
    });

    const addNote = (e: FormEvent) => {
        e.preventDefault();
        run(async () => {
            await appendEntry(caseId(selected), 'note', { text: note.trim() });
            setNote('');
        });
    };

    const setAwareTime = (e: FormEvent) => {
        e.preventDefault();
        run(async () => {
            const awareAt = new Date(aware);
            if (awareAt.getTime() > Date.now()) throw new Error('The time you became aware cannot be in the future.');
            await appendEntry(caseId(selected), 'aware', { awareAt: awareAt.toISOString() });
            setAware('');
        });
    };

    const savedLogs = selected?.filter(e => e.type === 'logs').at(-1)?.data;
    const systems = ticked ?? savedLogs?.systems?.split('; ') ?? [];

    const setLogs = (e: FormEvent) => {
        e.preventDefault();
        run(async () => {
            const startedAt = started ? new Date(started).toISOString() : savedLogs?.startedAt ?? '';
            if (Date.parse(startedAt) > Date.now()) throw new Error('The attack start cannot be in the future.');
            if (!systems.length) throw new Error('Tick at least one system you use.');
            await appendEntry(caseId(selected), 'logs', { startedAt, systems: systems.join('; ') });
            setStarted('');
            setTicked(null);
        });
    };

    const download = () => saveFile(`case-${caseId(selected).slice(0, 8)}.json`, exportCase(selected), 'application/json');

    const remove = () => {
        if (confirm('Delete this case from this browser? Export it first if you need to keep it.')) {
            run(() => deleteCase(caseId(selected)));
        }
    };

    const awareAt = selected?.filter(e => e.type === 'aware').at(-1)?.data.awareAt;
    const status = selected && intact[finalHash(selected)];

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-5xl mx-auto w-full">
            <PageHeader title="Cases" note="Keep a dated record of an incident and see how long you have to report it. Cases stay in this browser only and are lost if you clear its data, so export the ones you need.">
                <label className="btn-outline cursor-pointer focus-within:ring-2 focus-within:ring-blue-600">
                    <Upload className="w-4 h-4" aria-hidden="true" />Check and import a case
                    <input type="file" accept=".json" className="sr-only" disabled={busy} onChange={e => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) importFile(file);
                    }} />
                </label>
            </PageHeader>

            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}

            <form onSubmit={startCase} className="flex flex-wrap items-end gap-3">
                <label className="text-sm font-medium text-slate-900 flex-1 min-w-[220px]">
                    Had an incident of your own?
                    <input required pattern=".*\S.*" placeholder="For example, finance mailbox taken over" className="field block w-full mt-1.5 font-normal" value={incident} onChange={e => setIncident(e.target.value)} />
                </label>
                <button className="btn-outline" disabled={busy}>Start a case</button>
            </form>

            {!selected ? (
                <p className="panel p-8 text-sm text-slate-700">No cases yet. Start one above, or open a report in <Link to="/ai-threats" className="text-blue-700 underline">AI threats</Link> and choose “Open a case”.</p>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-3">
                        <select aria-label="Case" className="field flex-1 min-w-[220px]" value={caseId(selected)} onChange={e => select(e.target.value)}>
                            {cases.map(c => <option key={caseId(c)} value={caseId(c)}>{c[0].data.title}</option>)}
                        </select>
                        <button type="button" className="btn-outline" onClick={download}><Download className="w-4 h-4" aria-hidden="true" />Export</button>
                        <button type="button" className="btn-outline" onClick={remove} disabled={busy}><Trash2 className="w-4 h-4" aria-hidden="true" />Delete</button>
                    </div>

                    <section aria-labelledby="evidence-clock" className="panel p-5 space-y-4">
                        <div>
                            <h2 id="evidence-clock" className="text-lg font-semibold text-slate-900">Evidence Clock</h2>
                            <p className="text-sm text-slate-700">Many systems delete their logs after a set time. See which to save first.</p>
                        </div>
                        <form onSubmit={setLogs} className="space-y-4">
                            <label className="block text-sm font-medium text-slate-900">
                                When did the attack start?
                                <input type="datetime-local" required={!savedLogs} aria-describedby="started-hint" className="field block mt-1.5 font-normal" value={started} onChange={e => setStarted(e.target.value)} />
                            </label>
                            <p id="started-hint" className="text-xs text-slate-600">
                                {savedLogs ? `Saved as ${when(savedLogs.startedAt)}. Leave this empty to keep it.` : 'Not sure? Use the earliest sign you have found, or an earlier guess.'}
                            </p>
                            <fieldset>
                                <legend className="text-sm font-medium text-slate-900">Which of these do you use?</legend>
                                <div className="flex flex-wrap gap-x-5 gap-y-2 mt-1.5">
                                    {SYSTEMS.map(s => (
                                        <label key={s} className="flex items-center gap-2 text-sm text-slate-900">
                                            <input type="checkbox" checked={systems.includes(s)} onChange={e => setTicked(e.target.checked ? [...systems, s] : systems.filter(x => x !== s))} />{s}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <button className="btn-primary" disabled={busy}>{savedLogs ? 'Update' : 'Show what to save first'}</button>
                        </form>
                        {savedLogs && (
                            <ol className="space-y-3 text-sm">
                                {logClock(savedLogs.systems?.split('; ') ?? [], savedLogs.startedAt, now).map(log => (
                                    <li key={log.system + log.name} className="border border-sky-200 rounded-lg p-4 space-y-1">
                                        <p className={`text-lg font-semibold ${log.losing ? 'text-red-800' : 'text-slate-900'}`}>{log.text}</p>
                                        <p className="font-medium text-slate-900">{log.name} ({log.system})</p>
                                        {log.losing && <p className="text-slate-700">More may be deleted each day, so export what is left now.</p>}
                                        <p className="text-slate-700">{log.steps}</p>
                                        <p className="text-slate-600">Kept for {log.limit} by default. <a href={log.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">Official page<span className="sr-only"> for {log.name}</span></a></p>
                                    </li>
                                ))}
                            </ol>
                        )}
                        <p className="text-xs text-slate-600">
                            These are vendor defaults, checked on 27 December 2026. Your plan or settings may keep logs for more or less time, so check your own system. After you export a log, use “Hash an evidence file” in the case log below to record it.
                        </p>
                    </section>

                    <section aria-labelledby="deadlines" className="panel p-5 space-y-4">
                        <h2 id="deadlines" className="text-lg font-semibold text-slate-900">Time left to report</h2>
                        <form onSubmit={setAwareTime} className="flex flex-wrap items-end gap-3">
                            <label className="text-sm font-medium text-slate-900">
                                When did you become aware?
                                <input type="datetime-local" required className="field block mt-1.5 font-normal" value={aware} onChange={e => setAware(e.target.value)} />
                            </label>
                            <button className="btn-primary" disabled={busy}>{awareAt ? 'Correct the time' : 'Start countdown'}</button>
                        </form>
                        {awareAt && (
                            <ul className="grid md:grid-cols-2 gap-3 text-sm">
                                {DEADLINES.map(d => {
                                    const left = timeLeft(awareAt, d.hours, now);
                                    return (
                                        <li key={d.ref} className="border border-sky-200 rounded-lg p-4">
                                            <p className={`text-lg font-semibold ${left.overdue ? 'text-red-800' : 'text-slate-900'}`}>{left.text}</p>
                                            <p className="text-slate-700">{d.what}</p>
                                            <p className="text-slate-600">{d.ref}, at most {d.limit}</p>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        <p className="text-xs text-slate-600">
                            Not legal advice. These are outer limits, and only some will apply to you. EU AI Act Article 73 covers providers of high-risk AI systems on the EU market, whose main obligations start on 2 December 2027 or 2 August 2028. It also expects a report immediately once a causal link is established. UK GDPR has the same 72 hour limit as EU GDPR.
                        </p>
                    </section>

                    <section aria-labelledby="case-log" className="panel p-5 space-y-4">
                        <div className="flex flex-wrap items-baseline gap-3">
                            <h2 id="case-log" className="text-lg font-semibold text-slate-900">Case log</h2>
                            {status !== undefined && (
                                <p className={`text-sm font-semibold ${status ? 'text-green-800' : 'text-red-800'}`}>{status ? 'Hash chain intact' : 'Changed after it was saved'}</p>
                            )}
                        </div>
                        <form onSubmit={addNote} className="flex flex-wrap gap-3">
                            <input aria-label="New note" placeholder="Add a note" required pattern=".*\S.*" className="field flex-1 min-w-[220px]" value={note} onChange={e => setNote(e.target.value)} />
                            <button className="btn-outline" disabled={busy}>Add note</button>
                            <label className="btn-outline cursor-pointer focus-within:ring-2 focus-within:ring-blue-600">
                                Hash an evidence file
                                <input type="file" className="sr-only" disabled={busy} onChange={e => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (file) addEvidence(file);
                                }} />
                            </label>
                        </form>
                        <p className="text-xs text-slate-600">Evidence files are read on your computer and never uploaded. Only the name, size and SHA-256 hash are saved, so keep the original file.</p>
                        <ol className="space-y-3 text-sm">
                            {selected.map(entry => (
                                <li key={entry.hash} className="border-l-2 border-sky-200 pl-3">
                                    <p className="text-slate-600">{ENTRY_LABELS[entry.type]}, {when(entry.at)}</p>
                                    <p className="text-slate-900 break-words">{entryText(entry)}</p>
                                    {entry.type === 'report' && (
                                        <a href={entry.data.link} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline break-all">{entry.data.link}</a>
                                    )}
                                </li>
                            ))}
                        </ol>
                        <div className="border-t border-sky-100 pt-4 space-y-2 text-xs text-slate-600">
                            <p className="break-all">Final hash: <span className="font-mono text-slate-900">{finalHash(selected)}</span></p>
                            <CopyButton label="Copy final hash" getText={() => finalHash(selected)} />
                            <p>Keep this hash somewhere separate, such as a ticket or email. Without that copy, someone could drop the latest entries or rebuild the whole case with new hashes. Times come from this computer’s clock.</p>
                        </div>
                    </section>
                </>
            )}
        </div>
    );
};

export default Cases;
