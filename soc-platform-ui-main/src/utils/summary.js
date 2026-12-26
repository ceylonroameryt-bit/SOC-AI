const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
const decode = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (all, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : all;
});
const stripTags = s => s.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z!][^>]*(?:>|$)/gi, ' ');

/** A publisher's feed text without its HTML, encoded characters and "The post … appeared first on" ending. */
export function plainText(html = '') {
    return stripTags(decode(stripTags(html || '')))
        .replace(/\s+/g, ' ')
        .replace(/\s*The post .{3,300}? (?:appeared first|first appeared) on .*$/i, '')
        .replace(/\s*(?:Continue reading|Read more|Read full (?:article|story))\b.{0,120}$/i, '')
        .replace(/\s*(?:\[?(?:…|\.{3})\]?|\[(?:…|\.{3})?)\s*$/, '…')
        .replace(/([.!?])…$/, '$1')
        .trim();
}

const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
/** The first few sentences, in the publisher's own words. Empty when the feed only repeats the title. */
export function shortSummary(title, html, max = 320) {
    const text = plainText(html);
    if (!text.replace(/…$/, '') || text.replace(/…$/, '').toLowerCase() === plainText(title).toLowerCase()) return '';
    let out = '';
    for (const { segment } of sentences.segment(text)) {
        if (out && (out + segment).trim().length > max) return out.trim();
        out += segment;
    }
    return out.trim().length <= max ? out.trim() : `${out.slice(0, max).replace(/\s+\S*$/, '')}…`;
}
