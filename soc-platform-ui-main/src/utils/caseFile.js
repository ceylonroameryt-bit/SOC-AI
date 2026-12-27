// A case is an append-only list of entries. Each hash covers the entry and the hash before it,
// so editing, removing or reordering an earlier entry breaks every hash after it.
const STORAGE_KEY = 'tacticlens-cases';
const FORMAT = 'tacticlens-case-1';

export const sha256 = async bytes => {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
};

const hashEntry = e =>
    sha256(new TextEncoder().encode(JSON.stringify([e.prev, e.at, e.type, e.data])));

export const createEntry = async (type, data, prev = '') => {
    const entry = { at: new Date().toISOString(), type, data, prev };
    return { ...entry, hash: await hashEntry(entry) };
};

export const verifyCase = async entries => {
    let prev = '';
    for (const e of entries) {
        if (e.prev !== prev || e.hash !== await hashEntry(e)) return false;
        prev = e.hash;
    }
    return entries.length > 0;
};

export const finalHash = entries => entries[entries.length - 1].hash;

// The first hash never changes, so it identifies the case
export const caseId = entries => entries[0].hash;

const isEntry = e => {
    if (typeof e !== 'object' || e === null) return false;
    const { at, type, data, prev, hash } = e;
    return [at, prev, hash].every(v => typeof v === 'string')
        && ['report', 'incident', 'note', 'evidence', 'aware', 'logs'].includes(type)
        && typeof data === 'object' && data !== null
        && Object.values(data).every(v => typeof v === 'string');
};

const isCase = value =>
    Array.isArray(value) && value.length > 0 && value.every(isEntry) && ['report', 'incident'].includes(value[0].type);

export const exportCase = entries => JSON.stringify({
    format: FORMAT,
    howToVerify: 'hash = SHA-256 of the UTF-8 JSON text of [prev, at, type, data]. Each prev must equal the hash of the entry before it.',
    entries
}, null, 2);

export const parseCase = text => {
    const parsed = JSON.parse(text);
    if (parsed?.format !== FORMAT || !isCase(parsed.entries)) throw new Error('This is not a case file from this app.');
    return parsed.entries;
};

export const loadCases = () => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    // Throw instead of returning an empty list, because the next save would overwrite the stored cases
    if (!Array.isArray(parsed) || !parsed.every(isCase)) throw new Error('Saved cases in this browser are damaged.');
    return parsed;
};

const saveCases = cases => localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));

export const addCase = entries => {
    const cases = loadCases();
    if (cases.some(c => caseId(c) === caseId(entries))) throw new Error('This case is already saved in this browser.');
    saveCases([entries, ...cases]);
};

export const deleteCase = id => saveCases(loadCases().filter(c => caseId(c) !== id));

export const appendEntry = async (id, type, data) => {
    const before = loadCases().find(c => caseId(c) === id);
    if (!before) throw new Error('This case no longer exists.');
    const entry = await createEntry(type, data, finalHash(before));

    // Hashing is async, so another tab may have added an entry since
    const cases = loadCases();
    const current = cases.find(c => caseId(c) === id);
    if (!current || finalHash(current) !== entry.prev) throw new Error('This case changed in another tab. Try again.');
    current.push(entry);
    saveCases(cases);
};

const HOUR = 60 * 60 * 1000;

// Upper limits only: the AI Act also requires reporting immediately once a causal link is established
export const DEADLINES = [
    { ref: 'EU AI Act Art. 73(2)', what: 'Serious incident', hours: 15 * 24, limit: '15 days' },
    { ref: 'EU AI Act Art. 73(4)', what: 'Death of a person', hours: 10 * 24, limit: '10 days' },
    { ref: 'EU AI Act Art. 73(3)', what: 'Widespread infringement or critical infrastructure disruption', hours: 2 * 24, limit: '2 days' },
    { ref: 'GDPR Art. 33', what: 'Personal data breach', hours: 72, limit: '72 hours' }
];

export const timeLeft = (awareAt, hours, now) => {
    const ms = Date.parse(awareAt) + hours * HOUR - now;
    const total = Math.floor(Math.abs(ms) / HOUR);
    const text = `${Math.floor(total / 24)}d ${total % 24}h`;
    return { overdue: ms < 0, text: ms < 0 ? `Overdue by ${text}` : `${text} left` };
};
