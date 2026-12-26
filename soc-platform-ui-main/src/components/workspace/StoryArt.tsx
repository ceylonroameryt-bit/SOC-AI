import type { ReactNode } from 'react';

const N = '#1E3A8A', B = '#1D4ED8', M = '#2370CD', L = '#93C5FD', P = '#DBEAFE', S = '#BAE6FD', W = '#FFFFFF';

/* Drawings share a 320 x 120 frame. They show the category, not the event, so they are hidden from screen readers. */
const SCENES: Record<string, { bg: string; art: ReactNode }> = {
    login: { bg: B, art: <><circle cx="160" cy="60" r="95" fill={M} /><rect x="98" y="16" width="124" height="88" rx="8" fill={W} /><path d="M98 24a8 8 0 0 1 8-8h108a8 8 0 0 1 8 8v12H98z" fill={S} /><circle cx="108" cy="26" r="3" fill={B} /><circle cx="117" cy="26" r="3" fill={B} /><rect x="110" y="48" width="48" height="10" rx="3" fill={P} /><rect x="110" y="64" width="48" height="10" rx="3" fill={P} /><rect x="110" y="82" width="28" height="12" rx="3" fill={B} /><circle cx="190" cy="62" r="18" fill={L} /><circle cx="190" cy="58" r="7" fill={N} /><path d="M187 62h6l5 22h-16z" fill={N} /></> },
    chip: { bg: P, art: <><path d="M160 60 108 28M160 60l52-32M160 60l-52 34M160 60l52 32" stroke={M} strokeWidth="4" />{[[108, 28], [212, 28], [108, 94], [212, 92]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="11" fill={W} /><circle cx={x} cy={y} r="5" fill={M} /></g>)}<rect x="134" y="34" width="52" height="52" rx="9" fill={B} /><path d="m164 42-16 21h10l-4 16 17-22h-10z" fill={W} /></> },
    coins: { bg: S, art: <><rect y="106" width="320" height="14" fill={N} />{[[108, 92], [108, 78], [108, 64], [108, 50], [108, 36], [148, 92], [148, 78], [148, 64], [188, 92]].map(([x, y], i) => <rect key={i} x={x} y={y} width="36" height="13" rx="4" fill={i % 2 ? W : M} />)}<circle cx="205" cy="56" r="11" fill={W} stroke={B} strokeWidth="6" /><circle cx="229" cy="28" r="6" fill={W} stroke={B} strokeWidth="4" /></> },
    cards: { bg: N, art: <><rect x="124" y="14" width="100" height="62" rx="7" fill={S} transform="rotate(-8 174 45)" /><rect x="102" y="42" width="100" height="62" rx="7" fill={M} /><rect x="102" y="54" width="100" height="12" fill="#0F172A" /><rect x="112" y="76" width="18" height="13" rx="3" fill={W} /><path d="M138 79h34M138 87h24" stroke={P} strokeWidth="4" strokeLinecap="round" /><circle cx="204" cy="86" r="20" fill={W} /><path d="M204 75v13" stroke={B} strokeWidth="5" strokeLinecap="round" /><circle cx="204" cy="97" r="3" fill={B} /></> },
    phone: { bg: S, art: <><circle cx="160" cy="70" r="66" fill={P} /><rect x="130" y="10" width="60" height="120" rx="9" fill={N} /><rect x="135" y="20" width="50" height="110" fill={W} /><rect x="124" y="64" width="72" height="22" rx="4" fill={L} />{[34, 54, 75, 96].map((y, i) => <g key={y}><circle cx="146" cy={y} r="6" fill={i === 2 ? N : M} /><rect x="156" y={y - 3} width="24" height="6" rx="3" fill={i === 2 ? B : S} /></g>)}</> },
    city: { bg: N, art: <><circle cx="214" cy="34" r="13" fill={P} /><path d="M0 60h30v60H0zM62 48h28v72H62zM210 64h30v56h-30zM262 80h58v40h-58z" fill={B} /><path d="M30 84h32v36H30zM90 78h30v42H90zM240 84h22v36h-22zM190 56h20v64h-20z" fill={M} /><path d="M68 56h6v8h-6zM78 56h6v8h-6zM68 70h6v8h-6zM216 74h6v8h-6zM228 88h6v8h-6z" fill={S} /><path d="M145 64V50a15 15 0 0 1 30 0v14" fill="none" stroke={W} strokeWidth="8" /><rect x="134" y="62" width="52" height="42" rx="6" fill={W} /><circle cx="160" cy="80" r="5" fill={B} /><path d="M158 82h4v11h-4z" fill={B} /></> },
    mail: { bg: P, art: <><rect x="104" y="36" width="112" height="70" rx="8" fill={W} /><path d="m106 40 54 40 54-40" fill="none" stroke={B} strokeWidth="6" strokeLinejoin="round" /><path d="M196 0v38a14 14 0 1 1-28 0v-4" fill="none" stroke={N} strokeWidth="5" strokeLinecap="round" /><circle cx="196" cy="4" r="5" fill={N} /></> },
    chat: { bg: B, art: <><path d="M84 24h90a8 8 0 0 1 8 8v34a8 8 0 0 1-8 8h-62l-18 14V74H84a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8z" fill={W} /><path d="M92 42h64M92 56h40" stroke={L} strokeWidth="6" strokeLinecap="round" /><path d="M150 82h86a8 8 0 0 0 8-8V52a8 8 0 0 0-8-8h-46" fill={S} /><path d="m226 82 12 14V82z" fill={S} /><path d="M204 54v10" stroke={N} strokeWidth="5" strokeLinecap="round" /><circle cx="204" cy="73" r="3" fill={N} /></> },
    bug: { bg: S, art: <><path d="M160 40v66M128 50l-18-12M124 70h-22M128 90l-18 12M192 50l18-12M196 70h22M192 90l18 12" stroke={N} strokeWidth="5" strokeLinecap="round" /><ellipse cx="160" cy="72" rx="32" ry="38" fill={B} /><path d="M136 46a26 26 0 0 1 48 0z" fill={N} /><path d="M160 46v64" stroke={S} strokeWidth="4" /><circle cx="146" cy="68" r="6" fill={L} /><circle cx="174" cy="68" r="6" fill={L} /><circle cx="148" cy="90" r="5" fill={L} /><circle cx="172" cy="90" r="5" fill={L} /></> },
    terminal: { bg: N, art: <><rect x="88" y="16" width="144" height="92" rx="8" fill={W} /><path d="M88 24a8 8 0 0 1 8-8h128a8 8 0 0 1 8 8v10H88z" fill={L} /><path d="m102 48 12 10-12 10M122 70h20" fill="none" stroke={B} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path d="M102 88h60M172 88h28M154 56h62M154 70h36" stroke={P} strokeWidth="6" strokeLinecap="round" /></> },
    target: { bg: P, art: <><circle cx="160" cy="60" r="46" fill={W} /><circle cx="160" cy="60" r="34" fill="none" stroke={M} strokeWidth="6" /><circle cx="160" cy="60" r="16" fill="none" stroke={B} strokeWidth="6" /><circle cx="160" cy="60" r="5" fill={N} /><path d="M160 4v26M160 90v26M104 60h26M190 60h26" stroke={N} strokeWidth="5" strokeLinecap="round" /></> },
    globe: { bg: B, art: <><circle cx="160" cy="64" r="44" fill={S} /><path d="M116 64h88M160 20c-28 26-28 62 0 88M160 20c28 26 28 62 0 88M124 40h72M124 88h72" fill="none" stroke={M} strokeWidth="4" /><path d="M70 30c40-22 80-10 100 22" fill="none" stroke={W} strokeWidth="4" strokeDasharray="8 7" /><circle cx="70" cy="30" r="8" fill={W} /><circle cx="172" cy="56" r="9" fill={N} /></> },
    links: { bg: S, art: <>{[86, 146, 206].map((x, i) => <rect key={x} x={x - 12} y="44" width="52" height="32" rx="16" fill="none" stroke={i === 1 ? W : i ? M : B} strokeWidth="10" />)}<path d="m164 18-6 14M184 20l4 13M160 102l5-13" stroke={N} strokeWidth="5" strokeLinecap="round" /></> },
    boxes: { bg: N, art: <>{[[84, 62], [136, 62], [188, 62], [110, 16], [162, 16]].map(([x, y], i) => <g key={i}><rect x={x} y={y} width="46" height="42" rx="4" fill={i === 1 ? W : i % 2 ? L : M} /><path d={`M${x + 18} ${y}h10v14h-10z`} fill={i === 1 ? B : N} /></g>)}</> },
    cloud: { bg: B, art: <><path d="M112 92a24 24 0 0 1 2-48 36 36 0 0 1 68-6 28 28 0 0 1 24 54z" fill={W} /><circle cx="146" cy="66" r="10" fill="none" stroke={M} strokeWidth="6" /><path d="M156 66h32M178 66v10M188 66v8" stroke={M} strokeWidth="6" strokeLinecap="round" /></> },
    people: { bg: P, art: <>{[[112, M], [208, M], [160, B]].map(([x, c]) => <g key={x}><circle cx={x} cy="44" r="16" fill={c as string} /><path d={`M${+x - 28} 104a28 34 0 0 1 56 0z`} fill={c as string} /></g>)}<rect x="142" y="80" width="36" height="22" rx="4" fill={W} /><path d="M148 88h14M148 95h22" stroke={L} strokeWidth="4" /></> },
    servers: { bg: N, art: <>{[18, 48, 78].map((y, i) => <g key={y}><rect x="100" y={y} width="120" height="25" rx="5" fill={i === 1 ? W : M} /><circle cx="114" cy={y + 12} r="4" fill={i === 1 ? B : S} /><circle cx="126" cy={y + 12} r="4" fill={i === 1 ? L : S} /><path d={`M164 ${y + 12}h44`} stroke={i === 1 ? L : P} strokeWidth="5" strokeLinecap="round" /></g>)}</> },
    wave: { bg: S, art: <><rect y="100" width="320" height="20" fill={M} /><path d="M20 72h76l14-34 22 62 20-84 18 72 12-16h118" fill="none" stroke={B} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" /><circle cx="152" cy="16" r="8" fill={N} /></> },
    robot: { bg: B, art: <><path d="M160 30V14" stroke={W} strokeWidth="5" /><circle cx="160" cy="12" r="6" fill={S} /><rect x="116" y="30" width="88" height="64" rx="14" fill={W} /><circle cx="142" cy="58" r="9" fill={B} /><circle cx="178" cy="58" r="9" fill={B} /><path d="M144 78h32" stroke={L} strokeWidth="6" strokeLinecap="round" /><path d="M104 52v22M216 52v22" stroke={S} strokeWidth="8" strokeLinecap="round" /></> },
    scales: { bg: P, art: <><path d="M160 18v84M104 36h112" stroke={N} strokeWidth="6" strokeLinecap="round" /><path d="M134 106h52" stroke={N} strokeWidth="9" strokeLinecap="round" /><path d="m104 38-22 40h44zM216 38l-22 40h44z" fill="none" stroke={M} strokeWidth="4" strokeLinejoin="round" /><path d="M80 78h48a24 16 0 0 1-48 0zM192 78h48a24 16 0 0 1-48 0z" fill={B} /></> },
    paper: { bg: S, art: <><rect x="110" y="12" width="100" height="100" rx="6" fill={W} /><rect x="122" y="26" width="40" height="30" rx="3" fill={M} /><path d="M172 30h26M172 42h26M172 54h18M122 70h76M122 82h76M122 94h50" stroke={L} strokeWidth="5" strokeLinecap="round" /></> },
};
const BY_CATEGORY: Record<string, [string, string]> = {
    'vuln-disclosure': ['login', 'chip'],
    'breaches-data-exposure': ['cards', 'phone'],
    'ransomware-extortion': ['city', 'servers'],
    'malware': ['bug', 'terminal'],
    'phishing-social-engineering': ['mail', 'chat'],
    'threat-actors-campaigns': ['target', 'globe'],
    'supply-chain-attacks': ['links', 'boxes'],
    'cloud-identity-attacks': ['cloud', 'people'],
    'ddos-service-disruption': ['wave', 'servers'],
    'ai-security': ['robot', 'chip'],
    'policy-privacy': ['scales', 'people'],
    'general-security-news': ['paper', 'globe'],
};

export default function StoryArt({ category, title = '', second = false, className = '' }: { category: string; title?: string; second?: boolean; className?: string }) {
    const money = /\$|crypto|coin|bank|million/i.test(title);
    const { bg, art } = SCENES[money ? 'coins' : (BY_CATEGORY[category] ?? BY_CATEGORY['general-security-news'])[second ? 1 : 0]];
    return (
        <div aria-hidden="true" className={`overflow-hidden ${className}`} style={{ background: bg }}>
            <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid meet" className="block w-full h-full">{art}</svg>
        </div>
    );
}
