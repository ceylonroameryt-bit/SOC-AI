/**
 * impactFacts.js
 * Who and what a story says is affected, read from its own title and summary. Nothing is guessed:
 * an incident or flaw story that names nothing gives empty lists, and any other article gives null.
 */
const PRODUCTS = [
    // [shown as, pattern]. Order matters only for display.
    ['iPhone and iPad', /\b(?:iPhones?|iPads?|iOS|iPadOS)\b/], ['Mac', /\b(?:macOS|Macs?|MacBooks?)\b/], ['Android', /\bAndroid\b/],
    ['Microsoft 365', /\b(?:Microsoft|Office|M) ?365\b/], ['Microsoft SharePoint', /\bSharePoint\b/], ['Microsoft Exchange', /\bExchange (?:Server|Online)\b|\bMicrosoft Exchange\b/],
    ['Microsoft IIS', /\bIIS\b/], ['Microsoft Teams', /\bMicrosoft Teams\b/], ['Microsoft Azure', /\bAzure\b/], ['Microsoft Entra ID', /\bEntra\b/], ['Active Directory', /\bActive Directory\b/], ['Windows', /\bWindows\b/],
    ['Linux', /\bLinux\b/], ['Debian', /\bDebian\b/], ['Ubuntu', /\bUbuntu\b/], ['Google Chrome', /\bChrome\b/], ['Chromium', /\bChromium\b/], ['Firefox', /\bFirefox\b/], ['Google Cloud', /\bGoogle Cloud\b|\bGCP\b/],
    ['AWS', /\bAWS\b|\bAmazon Web Services\b/], ['WordPress', /\bWordPress\b/], ['WhatsApp', /\bWhatsApp\b/], ['Telegram', /\bTelegram\b/], ['Signal', /\bSignal (?:app|messenger|accounts?|users?)\b/i], ['GitHub', /\bGitHub\b/], ['GitHub Actions', /\bGitHub Actions?\b/],
    ['npm packages', /\bnpm\b/i], ['Python packages (PyPI)', /\bPyPI\b/], ['Node.js', /\bNode\.?js\b/i], ['Docker', /\bDocker\b/], ['Kubernetes', /\bKubernetes\b/], ['Cisco devices', /\bCisco (?:IOS|ASA|Catalyst|SD-WAN|routers?|switch(?:es)?|firewalls?)\b/i],
    ['VMware ESXi', /\bESXi\b/], ['VMware vCenter', /\bvCenter\b/], ['Android TV boxes', /\bTV Boxes\b/i], ['Bluetooth devices', /\bBluetooth\b/], ['Wi-Fi routers', /\b(?:Wi-?Fi|home) routers?\b/i], ['VS Code', /\bVS ?Code\b|\bVisual Studio Code\b/], ['Outlook', /\bOutlook\b/], ['OpenSSH', /\bOpenSSH\b/], ['Oracle Database', /\bOracle Database\b/]
];
// Vendor names that are also ordinary words, or too broad to say what is affected.
const AMBIGUOUS = /^(?:Nice|Quest|Progress|Checkbox|Daemon|Arm|Git|Rails|Sudo|Looking Glass|Core|Meta|Signal|Intel|Multiple Vendors|IETF|Samsung|Google|Microsoft|Linux|Android|WordPress|Docker|Apple|Elastic|Redis|Plex|Widget Factory|Npm package|Red Hat|AMI|LG|PHP Group|Vanderbilt University|Acclaim Systems|Prettier|Versa|Dell|Splunk|Mozilla|IBM|Oracle|Nx|Perl|Primetek|React Native Community|Cobalt Strike|Check Point Research)$/;
// These companies also publish research, so "Google finds…" says who reported it, not who is affected.
const REPORTERS = 'Google|Microsoft|Kaspersky|Cisco(?: Talos)?|Check Point|Trend Micro|Sophos|Fortinet|Symantec|McAfee|Splunk|Tenable|JFrog|Elastic|Cloudflare|OpenAI|Anthropic|Palo Alto Networks|Unit 42|IBM|AWS|GitHub|Akamai|Mandiant|CrowdStrike|SentinelOne|Zscaler|Rapid7|Qualys|Wiz|Snyk|Sonatype|Aquasecurity|Docker';
const REPORTING = new RegExp(String.raw`\b(?:${REPORTERS})(?:['’]s)?(?: (?:Threat Intelligence|Security|researchers?|labs?|analysts?))* (?:finds?|found|uncovers?|discovers?|discloses?|links?|shares?|warns?|details?|reveals?|says?|identif\w+|observes?|reports?|launches|releases|unveils|adds|introduces|researchers?|attributes?|tracks?|spots?|analy[sz]\w+)\b`, 'g');
// A name beside these words belongs to the attacker or the tool, not to what is affected.
const THREAT = /^(?:ransomware|malware|backdoor|botnet|trojan|stealer|infostealer|rat|gang|group|hackers?|campaign|spyware|worm|loader|rootkit|operation|actors?|skimmer|operators?)$/i;

// Describes the flaw, never a product.
const FLAW_WORD = /^(?:zero-?days?|0-?days?|zero-?click|n-?days?|rce|cves?|sql|xss|ssrf|csrf|llms?|poc|dos|ddos|http\/?\d?|api|apis|dns|tcp|pre-auth|lpe|oh)$/i;
const PLACE = /^(?:JPN|Japan|Singapore|South Korea|Korea|Germany|France|Italy|Spain|Ireland|Netherlands|Belgium|Poland|Ukraine|Sweden|Norway|Finland|Denmark|Switzerland|Austria|Australia|New Zealand|Canada|Mexico|Brazil|India|Pakistan|Bangladesh|Sri Lanka|Indonesia|Malaysia|Vietnam|Thailand|Philippines|Taiwan|Israel|Turkey|Türkiye|Egypt|Nigeria|Kenya|South Africa|Belarus|Romania|Greece|Portugal|Florida|Texas|California|Virginia|Alabama|Europe|European|Africa|Asia|America)$/i;
const ROUNDUP = /\brecap\b|\bround-?up\b|\bweekly\b|\bin other news\b|\bbug bytes\b|\bweek \d+\b|\bnewsletter\b|\btop \d+\b|\bstormcast\b|\btrends?\b|\bpredictions?\b|\bto (?:buy|acquire)\b|\bacqui(?:res?|sition)\b|\bwebinar\b|\bpodcast\b|^\S+ launches\b|^(?!CVE)[^,:]+(?:, [^,:]+){4,}$/i;

const INCIDENT = /\bbreach(?:es|ed)?\b|\bcyber[- ]?(?:attack|incident)|\bhack(?:ed|s)?\b|\bransomware\b|\bdata (?:leak|theft|stolen)|\bstole\b|\bstolen\b|\bleaked\b|\bsecurity incident\b|\bintrusion\b|\bcompromised?\b|\boutage\b|\bsystems? offline\b|\bcustomer (?:data|credentials)\b/i;
const ORG_WORD = /^(?:Health|Healthcare|Hospitals?|Clinics?|Medical|Diagnostics|Financial|Bank|Group|Holdings|University|College|Schools?|Networks?|Systems?|Technologies|Technology|Airlines?|Airways|Insurance|Services?|Solutions|Labs?|Corp(?:oration)?|Inc|Ltd|LLC|PLC|Co|Company|County|City|Department|Ministry|Agency|Authority|Council|Government|Police|Center|Centre|Foundation|Industries|International|Energy|Electric|Motors|Pharma|Media|Games|Security|Software|Cloud|Mobile|Telecom|Communications|Logistics|Law|Partners|Capital|Pay|Payments|Credit|Union|Store|Stores|Source|Society|Association|Institute|District|Service|Care|Dental|Development|National|Memorial|Limited)$/;
const JOIN = /^(?:&|of|and|the|for|de|la)$/i;
const NOT_ORG = /^(?:hackers?|attackers?|researchers?|how|what|why|when|who|where|the|a|an|new|more|over|this|that|these|two|three|top|massive|major|critical|data|cyber|cyberattack|security|breach|ransomware|malware|fake|ai|us|uk|eu|u\.s|china|russia|iran|north|cisa|fbi|nsa|ico|report|alleged|suspected|customer|customers|patient|patients|supplier|vendor|update|updated|november|december|january|october|weekly|daily|inside|lessons|and|former|several|many|your|you|you've|we|i|it|is|are|in|on|at|by|from|for|to|as|if|no|not|after|before|with|without|private|public|personal|school|schools|hospital|hospitals|bank|banks|company|companies|government|burned|my|micropatches|nemesiis|pwned|rewind|zones|introducing|japanese|dutch|american|british|german|french|chinese|russian|israeli|indian|korean|italian|spanish|swedish|polish|canadian|australian|irish|gaming|washington|south|trump|iotw|isp|owasp|tailgating|threatwatch|armory|nic|snapigee|exploit-agnostic|zeroday\.cloud|gpt.*|\d+-(?:second|minute|hour|day|year).*|cve.*)$/i;
const VERBS = String.raw`(?:has |have |is |was |were |are )?(?:confirm|disclos|report|say|said|warn|suffer|notif|investigat|take|took|reset|hit by|hacked|breached|shut|restrict|face|fac|suspend|pull|admit|acknowledg|reveal|respond|recover|alert|discover|compromised|down|become|exposed|leak|los|resum|restor|offline)`;
const SUBJECT = new RegExp(String.raw`^(?:(?:breaking|update|exclusive|news alert)\s*:\s*)?(.{2,70}?)(?:['’]s?)? (?:(?:data |security |vendor |cyber ?|crm |cloud |customer |healthcare |third[- ]party |itsm )*(?:breach|leak|cyber ?attack|cyber ?incident|hack|ransomware attack|security incident|outage)\b|${VERBS}\w*\b)`, 'i');
const OBJECT = /\b(?:breach(?:es|ed)?(?: at| of)?|attacks?(?: on| at| against)|cyber ?attacks?(?: on| at| against| hits?)|cyberattack(?: on| at| against| hits?)|hack(?:ed|s)?(?: of| at| into)?|hits?|stole(?:n)?(?: data)? from|targets?|compromised?|offline at|incident at) /gi;

const sentenceCase = title => { const w = title.split(' ').slice(1).filter(x => x.length > 3); return w.filter(x => /^\p{Ll}/u.test(x)).length > w.length * 0.4; };
const clean = w => w.replace(/^[("'‘“[]+|[)"'’”\],:;.!?]+$/g, '').replace(/['’]s$/, '');
/** Reads a proper name from the start of `text`: names, joined by words such as Health, Bank or "of". */
function nameAt(text, isName, max = 6) {
    const out = [];
    const tokens = text.trim().split(/\s+/);
    for (let i = 0; i < tokens.length && out.length < max; i++) {
        const w = clean(tokens[i]);
        const next = clean(tokens[i + 1] || '');
        const capital = /^[\p{Lu}\d]/u.test(w) || /^\p{Ll}+\p{Lu}/u.test(w);
        if (isName(w) || (capital && ORG_WORD.test(w) && (out.length > 0 || isName(next) || ORG_WORD.test(next)))) out.push(w);
        else if (out.length > 0 && JOIN.test(w) && (isName(next) || (/^\p{Lu}/u.test(next) && ORG_WORD.test(next)))) out.push(w);
        else break;
        if (/[,:;.!?)]$/.test(tokens[i]) && !/^(?:Inc|Ltd|Co|Corp)\.$/.test(tokens[i])) break;
    }
    const after = clean(tokens[out.length] || '');
    while (out.length && PLACE.test(out.join(' '))) out.pop();
    return out.length > 0 && !out.every(w => ORG_WORD.test(w) || /^\d/.test(w)) && !THREAT.test(after) && !/^exploit kit/i.test(tokens.slice(out.length).join(' ')) ? out.join(' ') : null;
}

const DAMAGE = [
    ['Attackers can run their own code', /\bremote code execution\b|\bRCE\b|\b(?:arbitrary|malicious|remote) (?:code|commands?)\b|\b(?:run|runs|running|execute|executes) (?:\w+ ){0,3}(?:code|commands?|payload)\b|\b(?:code|command) execution\b|\bcommand injection\b/i],
    ['Attackers can take full control', /\broot (?:access|privileges|commands?)\b|\bas root\b|\badmin(?:istrator)? (?:access|accounts?|privileges|rights)\b|\baccount takeover\b|\btake ?over (?:\w+ ){0,3}(?:devices?|servers?|accounts?|iphones?|systems?)\b|\bprivilege escalation\b|\bescalate privileges\b/i],
    ['Attackers can get in without a login', /\bauth(?:entication|orization)? bypass\b|\bbypass(?:es|ing)? (?:the )?(?:auth\w*|login|mfa|2fa)\b|\bpre-?auth(?:entication)?\b|\bunauthenticated\b|\bwithout (?:an account|a password|logging in|authentication)\b/i],
    ['Traffic can be read', /\bintercept(?:s|ed|ing)? (?:\w+ ){0,4}traffic\b|\bman-in-the-middle\b|\beavesdrop/i],
    ['Data stolen or exposed', /\bdata (?:breach|leak|theft|exposure)\b|\b(?:stole|stolen|steal|steals|stealing|leaked|exposed|exposes|exposing)\b[^.]{0,60}\b(?:data|records?|information|credentials?|passwords?|files?|details|photos|documents?|numbers?|keys?|accounts?|ids?|secrets)\b|\b(?:data|records?|information|credentials?|details|accounts?)\b[^.]{0,30}\b(?:stolen|leaked|exposed|breached)\b|\bbreached accounts\b/i],
    ['Money stolen', /[$€£]\s?[\d.,]+\s?(?:million|billion|[mk])\b[^.]{0,25}\b(?:stolen|stole|theft|drained|withdrawals)\b|\b(?:steal|stole|stolen|drained?)\b[^.]{0,15}(?:[$€£]\s?[\d.,]+|\b(?:corporate|customer|crypto|user) funds\b)/i],
    ['Service disrupted', /\boffline\b|\boutages?\b|\bdisrupt(?:ed|s|ing|ion)\b|\bdenial[- ]of[- ]service\b|\bDDoS\b|\bshut(?:s|ting)? down\b/i],
    ['Systems locked by ransomware', /\bransomware attack\b|\bransomware\b[^.]{0,40}\bencrypt\w*|\bencrypt(?:ed|ing|s)\b[^.]{0,40}\b(?:files|servers|systems|boxes)\b/i]
];
const SCALE = /\b((?:more than |over |about |around |nearly |almost |up to |at least )?(?<!\b(?:Microsoft|Office|M) ?)(?<![\d.,])\d+(?:[.,]\d+)*\+?(?: ?(?:million|billion|thousand)|[MK]\b)?) ((?:\w+ ){0,1}?)(people|customers|users|patients|individuals|accounts|records|servers|devices|organi[sz]ations|companies|websites|sites|transactions|employees|members|students|travelers|travellers|victims)\b/i;

const HIT = /\b(?:affect|impact|expos|stole|leak|breach|compromis|belonging|notif|infect|steal|hit\b|hacks?\b|targeted|accessed|claimed|risk\b)/i;
const NOT_HIT = /\b(?:seiz|takedown|arrest|analy[sz]|scann|surve|rules\b|could have|nine in|\d+ in \d)/i;
const SIZE = /\b(?:serv(?:es?|ing)|has|have|with|manag(?:es?|ing)|operat(?:es?|ing)|used by|trusted by|base of|provid\w+|insur\w+)\b[^.,;]{0,40}$/i;

/** Builds a reader for one set of articles. Words that also appear in lower case somewhere in the set are not names. */
export function impactReader(corpus, kev = []) {
    const textOf = a => `${a.title || ''}. ${a.contentSnippet || ''}`;
    const plain = new Set(corpus.flatMap(a => textOf(a).match(/(?<![\p{L}\d./@-])\p{Ll}[\p{L}\d]{2,}/gu) || []));
    const isName = w => w.length > 1 && !FLAW_WORD.test(w) && !/Shell$/.test(w) && (/^[\w-]+\.(?:com|io|org|net|co|ai|app|dev|gov)$/i.test(w) || (/^\p{Lu}/u.test(w) || /^\p{Ll}+\p{Lu}/u.test(w) || /^\d+\p{Lu}/u.test(w)) && !plain.has(w.toLowerCase()) && !(w.includes('-') && plain.has(w.split('-').at(-1).toLowerCase()))) && !NOT_ORG.test(w) && !/^(?:CVE|GHSA)-/i.test(w);
    const vendors = [...new Set(kev.map(k => (k.vendor || '').replace(/\s*\(.*\)$/, '')))].filter(v => v.length > 2 && !AMBIGUOUS.test(v))
        .map(v => [v, new RegExp(String.raw`(?<![\p{L}\d-])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\p{L}\d])`, 'u')]);

    // Product names such as "Movable Type"; ones made only of ordinary words ("Media Server") say nothing.
    for (const name of new Set(kev.map(k => (k.product || '').replace(/\s*\(.*\)$/, '')))) {
        const words = name.split(' ');
        if (words.length > 1 && words.length < 5 && !AMBIGUOUS.test(name) && !/^Multiple |,/.test(name) && !words.every(w => plain.has(w.toLowerCase())) && !PRODUCTS.some(([, re]) => re.test(name)))
            vendors.push([name, new RegExp(String.raw`(?<![\p{L}\d-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\p{L}\d])`, 'u')]);
    }

    const systemsIn = text => {
        const t = text.replace(REPORTING, ' ');
        const words = new Set(t.split(/[^\p{L}\d.+-]+/u).flatMap(w => [w, w.replace(/[.-]+$/, '')]));
        const found = [...PRODUCTS, ...vendors.filter(([name]) => words.has(name.split(/[^\p{L}\d.+-]+/u)[0]))].filter(([, re]) => re.test(t)).map(([name]) => name);
        return found.filter(n => !found.some(m => m !== n && m.includes(n)));
    };

    return article => {
        const title = (article.title || '').replace(/\s+/g, ' ').trim();
        const text = textOf(article);
        if (article.victim) return { systems: [], companies: [article.victim.name], damage: [], scale: null };
        const incident = INCIDENT.test(title) || article.intelCategory === 'breaches-data-exposure';
        const flaw = /\bCVE-\d|vulnerab|\bflaws?\b|zero[- ]?day|\bbugs?\b|\bRCE\b|\bbypass|\bexploit(?:s|ed|ation)?\b|\bpatch(?:es|ed)?\b/i.test(title) || article.intelCategory === 'vuln-disclosure';
        const aboutFlaw = !flaw && /\bCVE-\d|vulnerab|\bflaws?\b|zero[- ]?day/i.test(text) && systemsIn(title).length > 0;
        if (ROUNDUP.test(title) || (!incident && !flaw && !aboutFlaw && !/^(?:malware|phishing-social-engineering|supply-chain-attacks|ransomware-extortion|ddos-service-disruption|cloud-identity-attacks|threat-actors-campaigns)$/.test(article.intelCategory || ''))) return null;

        const companies = [];
        if (incident) {
            const accounts = /^(.+?) - [\d,]+ breached accounts/.exec(title);
            const subject = SUBJECT.exec(title)?.[1];
            const headline = /^(.{2,60}?) (?:Data )?Breach(?: [–-] | \(|: What)/.exec(title);
            if (accounts) companies.push(accounts[1]);
            else if (headline && !NOT_ORG.test(headline[1].split(' ')[0]) && /^[\p{Lu}\d]|\./u.test(headline[1])) companies.push(headline[1]);
            else if (subject && !NOT_ORG.test(clean(subject.split(' ')[0]))) {
                for (const part of subject.split(', ')) {
                    // The name may follow a description: "Gaming giant Konami reveals…"
                    const words = part.split(' ');
                    const name = words.map((_, i) => nameAt(words.slice(i).join(' '), isName)).find(Boolean);
                    if (name) companies.push(name);
                }
                // "State Department takes…": ordinary words, but capitalised in a title that otherwise is not.
                if (!companies.length && sentenceCase(title) && /^(?:\p{Lu}[\p{L}'’]+ ){1,4}\p{Lu}[\p{L}'’]+$/u.test(subject) && ORG_WORD.test(subject.split(' ').at(-1))) companies.push(subject);
            }
            if (!companies.length) for (const m of title.matchAll(OBJECT)) {
                const name = nameAt(title.slice(m.index + m[0].length), isName);
                if (name) companies.push(name);
            }
        }

        const names = companies.filter(c => !PRODUCTS.some(([, re]) => re.test(c)));
        companies.splice(0, companies.length, ...names);

        let systems = systemsIn(title);
        if (flaw && !systems.length) {
            // "Adminer SQL Injection Vulnerability…", "flaw in Emacs"
            const start = title.replace(/^(?:CVE-[\d-]+[\s:,–-]*)+/, '');
            const spots = [/^/, /\bexploit(?:s|ing|ed)? (?:(?:\d+|one|two|three|four|five|an?|new|old|critical|unpatched|multiple) )*/i, /\b(?:in|affecting|via|on) /];
            const named = spots.map(re => re.exec(start)).filter(Boolean).map(m => nameAt(start.slice(m.index + m[0].length), isName, 4)).find(Boolean);
            const verb = named && new RegExp(`^${named.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:['’]s)? (?:warns?|finds?|reports?|says|flags|reveals?|uncovers?)\\b`, 'i').test(start);
            if (named && !verb && !new RegExp(`^(?:${REPORTERS})\\b`).test(named)) systems = [named];
        }
        if (!systems.length && (flaw || !incident)) systems = systemsIn((article.contentSnippet || '').slice(0, 300));
        systems = systems.filter(s => !companies.includes(s)).slice(0, 3);

        const said = text.replace(/[^.]*\b(?:no (?:evidence|sign|indication|customer|personal|user|data)|not (?:affected|stolen|exposed|accessed|compromised|impacted)|(?:wasn|weren|isn|aren)['’]t)\b[^.]*/gi, ' ');
        const damage = DAMAGE.filter(([, re]) => re.test(said)).map(([label]) => label).slice(0, 2);
        if (damage.includes('Money stolen') && !companies.length) companies.push(...systems.splice(0, 1));
        // A number counts only when its own sentence says those were hit: "serves 100 million customers" is the size of the company.
        const scale = said.split(/(?<=[^\d\s]{2}[.!?])\s+/).filter(x => HIT.test(x) && !NOT_HIT.test(x)).map(x => SCALE.exec(x)).find(m => m && !SIZE.test(m.input.slice(0, m.index)));
        return {
            systems,
            companies: [...new Set(companies.map(c => c.replace(/ Software$/, '')))].slice(0, 2),
            damage,
            scale: scale && !/^(?:19|20)\d\d$/.test(scale[1]) ? `${scale[1]} ${scale[3]}`.toLowerCase() : null
        };
    };
}
