import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
const { createEntry, verifyCase, exportCase, parseCase, addCase, appendEntry, loadCases, deleteCase, caseId, timeLeft } = await import('../src/utils/caseFile.js');

const makeCase = async () => {
    const a = await createEntry('report', { title: 'Test', link: 'https://example.com' });
    const b = await createEntry('note', { text: 'first' }, a.hash);
    const c = await createEntry('note', { text: 'second' }, b.hash);
    return [a, b, c];
};

test('an untouched case verifies, also after export and import', async () => {
    const c = await makeCase();
    assert.equal(await verifyCase(c), true);
    assert.equal(await verifyCase(parseCase(exportCase(c))), true);
});

test('editing, removing or reordering entries is detected', async () => {
    const [a, b, c] = await makeCase();
    assert.equal(await verifyCase([a, { ...b, data: { text: 'changed' } }, c]), false);
    assert.equal(await verifyCase([a, { ...b, at: '2020-01-01T00:00:00.000Z' }, c]), false);
    assert.equal(await verifyCase([a, c]), false);
    assert.equal(await verifyCase([a, c, b]), false);
});

test('import rejects files that are not cases', () => {
    assert.throws(() => parseCase('{}'));
    assert.throws(() => parseCase('null'));
    assert.throws(() => parseCase('{"format":"tacticlens-case-1","entries":[{"at":1}]}'));
});

test('saved cases can be extended and deleted, and simultaneous writes do not lose data', async () => {
    const c = await makeCase();
    addCase(c);
    assert.throws(() => addCase(c), /already saved/);
    const results = await Promise.allSettled([appendEntry(caseId(c), 'note', { text: 'x' }), appendEntry(caseId(c), 'note', { text: 'y' })]);
    assert.deepEqual(results.map(r => r.status).sort(), ['fulfilled', 'rejected']);
    assert.equal(loadCases()[0].length, 4);
    assert.equal(await verifyCase(loadCases()[0]), true);
    deleteCase(caseId(c));
    assert.deepEqual(loadCases(), []);
});

test('a case can start from your own incident, but not from a note', async () => {
    const incident = await createEntry('incident', { title: 'Mailbox taken over' });
    const logs = await createEntry('logs', { startedAt: '2026-12-01T00:00:00.000Z', systems: 'AWS; Google Cloud' }, incident.hash);
    assert.equal(parseCase(exportCase([incident, logs])).length, 2);
    assert.throws(() => parseCase(exportCase([logs])), /not a case file/);
});

test('damaged storage is reported, not overwritten', async () => {
    store.set('tacticlens-cases', '[{"bad":1}]');
    const c = await makeCase();
    assert.throws(() => addCase(c), /damaged/);
    assert.equal(store.get('tacticlens-cases'), '[{"bad":1}]');
});

test('countdown shows time left and overdue', () => {
    const aware = '2026-12-01T00:00:00.000Z';
    assert.deepEqual(timeLeft(aware, 72, Date.parse('2026-12-02T01:00:00Z')), { overdue: false, text: '1d 23h left' });
    assert.deepEqual(timeLeft(aware, 72, Date.parse('2026-12-05T02:00:00Z')), { overdue: true, text: 'Overdue by 1d 2h' });
});
