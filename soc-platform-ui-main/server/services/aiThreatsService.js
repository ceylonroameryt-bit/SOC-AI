import { plainText, shortSummary } from '../../src/utils/summary.js';

// Technique IDs and names: MITRE ATLAS release 2026.12 (https://atlas.mitre.org)
// `governance` lists provisions that may be relevant to this kind of incident. It is a pointer for review, not legal advice.
const LOGS = 'Full prompts and responses with timestamps, user and session IDs';
const VERSIONS = 'Model name and version, system prompt and guardrail settings at the time';

const ROBUSTNESS = { ref: 'EU AI Act Art. 15', why: 'High-risk AI systems must resist attempts to alter their use, outputs or performance' };
const LOGGING = { ref: 'EU AI Act Art. 12', why: 'High-risk AI systems must be able to record events automatically' };
const MEASURE_SECURITY = { ref: 'NIST AI RMF MEASURE 2.7', why: 'AI system security and resilience are evaluated and documented' };
const THIRD_PARTY = { ref: 'NIST AI RMF GOVERN 6.1', why: 'Policies cover risks from third-party AI software and data' };
const ISO_LOGS = { ref: 'ISO/IEC 42001 A.6.2.8', why: 'Event logs of the AI system are recorded' };
const ISO_SUPPLIERS = { ref: 'ISO/IEC 42001 A.10.3', why: 'Suppliers are managed in line with responsible AI use' };

export const TECHNIQUES = {
    'AML.T0051': {
        name: 'LLM Prompt Injection',
        match: /prompt[- ]injection|(?:hidden|malicious|injected) (?:prompt|instruction)s?/i,
        evidence: [LOGS, VERSIONS, 'The untrusted content the model read (email, web page, file), saved in its original form', 'Tool calls made after the injected content was read'],
        governance: [ROBUSTNESS, LOGGING, MEASURE_SECURITY, ISO_LOGS]
    },
    'AML.T0054': {
        name: 'LLM Jailbreak',
        match: /\bjailbr(?:eak|oke)|(?:bypass|evad)\w* (?:\w+ ){0,3}guardrails?/i,
        evidence: [LOGS, VERSIONS, 'Moderation and guardrail decisions for the session', 'Account and API key used, with source IP addresses'],
        governance: [ROBUSTNESS, MEASURE_SECURITY, ISO_LOGS]
    },
    'AML.T0011.002': {
        name: 'Poisoned AI Agent Tool',
        match: /(?:fake|malicious|poisoned|rogue|trojani[sz]ed) (?:[\w-]+ ){0,3}(?:skills?|mcp|plugins?|extensions?|agent tools?)\b|tool poisoning/i,
        evidence: ['The installed tool, skill or MCP server package with its SHA-256 hash', 'Agent configuration files (for example MCP settings and instruction files)', 'Tool-call logs, including arguments and results', 'Install source, publisher and install time', 'Processes and network connections started by the agent'],
        governance: [THIRD_PARTY, ROBUSTNESS, ISO_SUPPLIERS]
    },
    'AML.T0010': {
        name: 'Supply Chain Compromise',
        match: /hugging ?face|supply[- ]chain|malicious (?:ai )?models?\b|model repo|\bpickle\b|(?:pypi|npm) package|release pipeline/i,
        evidence: ['Model, dataset and package files with SHA-256 hashes', 'Dependency lock files and AI bill of materials', 'Build pipeline logs and the download source', 'Credentials reachable from the affected host'],
        governance: [THIRD_PARTY, ROBUSTNESS, ISO_SUPPLIERS]
    },
    'AML.T0053': {
        name: 'AI Agent Tool Invocation',
        match: /\bmcp\b(?=.*(?:flaw|vulnerab|attack|exploit|scan|abuse|hijack|expos))|(?:hijack|abus|exploit|trick)\w* (?:[\w-]+ ){0,3}(?:ai )?agents?\b/i,
        evidence: ['Tool-call logs, including arguments, results and approvals', 'Agent identity, permissions and tokens in use', LOGS, 'Audit logs of the systems the agent could reach'],
        governance: [LOGGING, ROBUSTNESS, MEASURE_SECURITY, ISO_LOGS]
    },
    // No single ATLAS technique covers every way an AI service leaks data, so this one has no ATLAS ID
    'ai-data-leak': {
        name: 'AI Data Leak',
        match: /(?:leak|expos|exfiltrat|steal|theft)\w* (?:[\w-]+ ){0,4}(?:chats?|conversations?|prompts?|training data|api keys?)\b|(?:chats?|conversations?|prompts?|training data|api keys?) (?:[\w-]+ ){0,2}(?:leak|expos|stolen|theft)/i,
        evidence: [LOGS, 'The leaked output and what data it contains', 'Data sources connected to the model (RAG, memory, files) and their access rules', 'List of affected people and records'],
        governance: [{ ref: 'GDPR Art. 33', why: 'A personal data breach may have to be reported within 72 hours' }, { ref: 'NIST AI RMF MEASURE 2.10', why: 'Privacy risk of the AI system is examined and documented' }, ROBUSTNESS]
    },
    'AML.T0020': {
        name: 'Training Data Poisoning',
        match: /(?:data|dataset|model|training)[- ]poisoning|poison\w* (?:[\w-]+ ){0,3}(?:training|datasets?|models?)\b/i,
        evidence: ['Training and fine-tuning dataset snapshots with SHA-256 hashes', 'Dataset origin and change history', 'Evaluation results before and after the suspected change', 'Access logs for the training storage'],
        governance: [{ ref: 'EU AI Act Art. 10', why: 'Training, validation and testing data need data governance' }, ROBUSTNESS, { ref: 'ISO/IEC 42001 A.7.5', why: 'The provenance of data is recorded' }]
    },
    'AML.T0048.004': {
        name: 'AI Intellectual Property Theft',
        match: /model (?:extraction|theft|stealing)|distillation attack|(?:steal|stole|distill?)\w* (?:[\w-]+ ){0,3}(?:models?|weights)\b/i,
        evidence: ['API query logs with volume per account and key', 'Account registration and payment details', 'Access logs for model weight storage', 'Rate-limit and abuse alerts'],
        governance: [{ ref: 'EU AI Act Art. 55', why: 'Providers of general-purpose models with systemic risk must protect the model with adequate cybersecurity' }, MEASURE_SECURITY]
    },
    'AML.T0088': {
        name: 'Generate Deepfakes',
        match: /deep-?fakes?|voice[- ]clon|cloned voice/i,
        evidence: ['Original media file with metadata and SHA-256 hash (not a screenshot)', 'Where and when it was received, with message headers or call records', 'Any payment or access request linked to it', 'A verified genuine sample for comparison'],
        governance: [{ ref: 'EU AI Act Art. 50', why: 'Deepfake content must be disclosed as artificially generated' }, { ref: 'NIST AI RMF MANAGE 4.3', why: 'Incidents are communicated, tracked and followed up' }]
    },
    'AML.T0016.002': {
        name: 'Generative AI (used by attackers)',
        match: /\b(?:ai|llm)[- ](?:assisted|powered|driven|enabled|generated|automated|developed) (?:[\w-]+ )?(?:attack|cyber ?attack|malware|phishing|hacking|intrusion|campaign|ransomware|zero-day)|\b(?:ai|agentic) (?:cyber ?)?(?:attacks?|attackers?|malware|phishing|ransomware)\b|(?:attackers?|(?<!ethical )hackers?|cybercriminals?|threat actors?) (?:[\w'’-]+ ){0,4}(?:use|uses|using|weaponi[sz]e)\w* (?:\w+ )?ai\b/i,
        evidence: ['Attacker scripts, malware and lures with SHA-256 hashes', 'Authentication, endpoint and network logs covering the intrusion', 'Request timing and volume that suggest automation', 'Any AI service traffic or API keys found on affected hosts'],
        governance: [{ ref: 'NIST AI RMF MANAGE 4.3', why: 'Incidents are communicated, tracked and followed up' }]
    }
};

const AI_TERMS = /\b(?:ai|gen-?ai|llms?|mcp|agentic|chatgpt|openai|anthropic|claude|gemini|copilot|deepseek|hugging ?face|langchain|litellm|ollama|prompt[- ]injection|deep-?fakes?|machine learning|language models?)\b/i;

// Some feeds put the whole article in the snippet, where a passing mention is not the story
const LEAD_CHARS = 300;

/** Techniques an article matches, each with the words that matched, so the page can show why. */
export function matchTechniques(title, snippet) {
    const text = `${plainText(title)} ${plainText(snippet || '').slice(0, LEAD_CHARS)}`;
    if (!AI_TERMS.test(text)) return [];
    return Object.entries(TECHNIQUES).flatMap(([id, { match }]) => {
        const found = match.exec(text);
        return found ? [{ id, matched: found[0] }] : [];
    });
}

const MAX_REPORTS = 200;

/** Newest AI-related reports with their techniques. Leak-site posts are gang claims, so they are left out. */
export function listAiThreats(articles) {
    const reports = articles
        .filter(a => a.section !== 'victims' && Date.parse(a.pubDate))
        .map(a => ({ a, techniques: matchTechniques(a.title, a.contentSnippet) }))
        .filter(({ techniques }) => techniques.length > 0)
        .sort((x, y) => Date.parse(y.a.pubDate) - Date.parse(x.a.pubDate))
        .slice(0, MAX_REPORTS)
        .map(({ a, techniques }) => ({
            id: a.id, title: plainText(a.title), link: a.link, source: a.source, pubDate: a.pubDate, severity: a.severity,
            summary: shortSummary(a.title, a.contentSnippet), techniques
        }));
    const guides = Object.fromEntries(Object.entries(TECHNIQUES).map(([id, { name, evidence, governance }]) => [id, { name, evidence, governance }]));
    return { reports, techniques: guides };
}
