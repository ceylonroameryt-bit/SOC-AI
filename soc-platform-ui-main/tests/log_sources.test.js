import test from 'node:test';
import assert from 'node:assert/strict';
import { LOG_SOURCES, SYSTEMS, logClock } from '../src/utils/logSources.js';

const DAY = 24 * 60 * 60 * 1000;
const start = '2026-12-01T00:00:00.000Z';

test('logs are listed soonest first, only for the chosen systems', () => {
    const logs = logClock(['Google Workspace', 'Microsoft Entra ID (Free)'], start, Date.parse(start) + 5 * DAY);
    assert.deepEqual(logs.map(l => [l.days, l.losing, l.text]), [[7, false, '2d 0h left'], [30, false, '25d 0h left'], [180, false, '175d 0h left']]);
    assert.deepEqual(logClock([], start, Date.now()), []);
    assert.deepEqual(logClock(['Unknown system'], start, Date.now()), []);
});

test('a passed limit says the first events are probably deleted', () => {
    const [log] = logClock(['Microsoft Entra ID (Free)'], start, Date.parse(start) + 8 * DAY);
    assert.deepEqual([log.losing, log.text], [true, 'First events probably deleted']);
});

test('every log has a limit, steps and an official link, and names can be saved in a case', () => {
    for (const s of LOG_SOURCES) {
        assert.ok(s.days > 0 && s.limit && s.steps && s.url.startsWith('https://'), s.name);
    }
    assert.ok(SYSTEMS.every(s => !s.includes(';')));
});
