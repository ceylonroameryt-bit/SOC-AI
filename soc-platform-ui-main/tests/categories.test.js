import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyRecord } from '../server/services/classificationEngine.js';

const cases = {
    'Singapore Healthcare Breach: Attackers Accessed Data of 1.1 Million People': 'breaches-data-exposure',
    'MongoDB addresses critical authentication bypass vulnerability in Ops Manager': 'vuln-disclosure',
    'Fake Muse apps kicked out of App Store over Facebook hijacking scheme': 'phishing-social-engineering',
    'Credit Card Skimmer Attacks on Ecommerce Are Back in a Big Way': 'malware',
    'Ivanti Takes ITSM Service Offline After ARTEX Attack': 'ddos-service-disruption',
    'Alleged ShinyHunters Members, BreachForums Founders Indicted': 'threat-actors-campaigns',
    'Cybersecurity Governance in the Age of AI': 'ai-security',
    'Section 702: Reauthorized But Still Needs a Warrant Requirement': 'policy-privacy',
    'A week in security (December 14 – December 20)': 'general-security-news',
    'Friday Squid Blogging: Two Hours of Squid': 'needs-classification',
};

test('title wording sorts stories the main signals miss, and leaves the rest unsorted', () => {
    for (const [title, expected] of Object.entries(cases)) {
        assert.equal(classifyRecord({ title, contentSnippet: '' }).intelCategory, expected, title);
    }
});

test('main signals still win over title wording', () => {
    const r = classifyRecord({ title: 'AI helps new botnet spread', contentSnippet: 'The infostealer uses a c2 server.' });
    assert.equal(r.intelCategory, 'malware');
    assert.notEqual(r.confidence, 50);
});
