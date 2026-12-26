import test from 'node:test';
import assert from 'node:assert/strict';
import { impactReader } from '../server/services/impactFacts.js';

const kev = [{ vendor: 'PaperCut', product: 'NG/MF' }, { vendor: 'Six Apart', product: 'Movable Type' }];
// Lower-case use elsewhere is what tells ordinary words from names.
const corpus = [{ title: 'filler', contentSnippet: 'the data breach exposes card details from users, health group confirms the attack and software flaw, hackers exploit critical type of zero, warns of chains, says study, cloud vendor' }];
const read = (title, contentSnippet = '', intelCategory = '') => impactReader([...corpus, { title, contentSnippet }], kev)({ title, contentSnippet, intelCategory });

test('a breach names the company, the damage and how many', () => {
    assert.deepEqual(read('Nexi Breach Exposes Card Data From About 42,000 Users'), { systems: [], companies: ['Nexi'], damage: ['Data stolen or exposed'], scale: 'about 42,000 users' });
    assert.deepEqual(read('Orlando Health confirms cyberattack').companies, ['Orlando Health']);
    assert.deepEqual(read('National Dental Data Breach – What We Know So Far (2026)').companies, ['National Dental']);
    assert.deepEqual(read('Claim', '', '') , null);
});

test('a flaw names the product, not the site or researcher reporting it', () => {
    assert.deepEqual(read('PaperCut warns of critical flaw').systems, ['PaperCut']);
    assert.deepEqual(read('Three Movable Type Vulnerabilities Exploited in Attacks').systems, ['Movable Type']);
    assert.deepEqual(read('Google uncovers zero-day flaw in Linux'), { systems: ['Linux'], companies: [], damage: [], scale: null });
    assert.deepEqual(read('Adminer Flaw Allows Remote Code Execution'), { systems: ['Adminer'], companies: [], damage: ['Attackers can run their own code'], scale: null });
});

test('nothing is filled in when the story does not say, and denials are not damage', () => {
    assert.deepEqual(read('Hackers exploit critical flaw'), { systems: [], companies: [], damage: [], scale: null });
    assert.deepEqual(read('Voyatek confirms cyberattack', 'The company says no customer data was stolen.').damage, []);
    assert.deepEqual(read('Singapore confirms cyberattack').companies, []);
    assert.equal(read('Palo Alto Networks to buy Terra after breach'), null);
});

test('a count is shown only when those people were hit', () => {
    assert.equal(read('MetLife confirms data breach', 'The benefits giant, which has over 100 million customers worldwide, is the latest victim of a breach.').scale, null);
    assert.equal(read('Phishing kit steals access', 'It is used to steal access to Microsoft 365 accounts.', 'malware').scale, null);
    assert.equal(read('Police takedown hits ransomware gang', 'They seized over 300 servers used in attacks that hit hospitals.').scale, null);
    assert.equal(read('Casio says breach exposed 1.35 million customer records').scale, '1.35 million records');
});
