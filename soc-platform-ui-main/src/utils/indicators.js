const FILE_NAME = /\.(?:exe|dll|pdf|docx?|xlsx?|pptx?|zip|rar|7z|txt|csv|log|js|ts|py|ps1|bat|cmd|vbs|sh|php|html?|png|jpe?g|gif|json|xml|yml|yaml|lnk|iso|msi|tmp|dat|bin)$/;
const HASHES = { 32: 'MD5 hash', 40: 'SHA-1 hash', 64: 'SHA-256 hash' };

/** Finds IPs, domains, file hashes and CVEs in pasted text, including defanged ones such as hxxp://bad[.]example. */
export function findIndicators(text) {
    const clean = text.replace(/\[\.\]|\(\.\)|\[dot\]/gi, '.').replace(/hxxp/gi, 'http');
    const found = new Map();
    const add = (value, type, label) => { if (!found.has(value)) found.set(value, { value, type, label }); };
    for (const [m] of clean.matchAll(/(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\.?\d)/g)) add(m, 'ip', 'IP address');
    for (const [m] of clean.matchAll(/(?<![a-z\d-])(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,24}(?![a-z\d-])/gi)) if (!FILE_NAME.test(m.toLowerCase())) add(m.toLowerCase(), 'domain', 'Domain');
    for (const [m] of clean.matchAll(/\b(?:[a-f\d]{64}|[a-f\d]{40}|[a-f\d]{32})\b/gi)) add(m.toLowerCase(), 'hash', HASHES[m.length]);
    for (const [m] of clean.matchAll(/\bCVE-\d{4}-\d{4,7}\b/gi)) add(m.toUpperCase(), 'cve', 'CVE');
    return [...found.values()].slice(0, 50);
}
