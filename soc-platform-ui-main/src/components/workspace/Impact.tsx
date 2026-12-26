export type ImpactFacts = { systems: string[]; companies: string[]; damage: string[]; scale: string | null };

/** Only the facts the story states, as label and value. */
// eslint-disable-next-line react-refresh/only-export-components
export const impactLines = (i: ImpactFacts): [string, string][] => ([
    ['Company', i.companies.join(', ')],
    ['System', i.systems.join(', ')],
    ['Impact', i.damage.join('. ')],
    ['How many', i.scale ?? ''],
] as [string, string][]).filter(([, value]) => value);

/** Who and what a story affects. The full version also says when the story names no company or system. Uses spans so it can sit inside a summary. */
export default function Impact({ impact, full }: { impact: ImpactFacts; full?: boolean }) {
    const known = impactLines(impact);
    const rows = full ? ['Company', 'System', 'Impact', 'How many'].map(label => [label, known.find(k => k[0] === label)?.[1] ?? 'Not stated']) : known;
    return rows.length === 0 ? null : (
        <span className="block space-y-1">
            {rows.map(([label, value]) => (
                <span key={label} className="flex gap-2 text-sm">
                    <span className="w-[4.75rem] flex-shrink-0 text-slate-600">{label}<span className="sr-only">: </span></span>
                    <span className={`min-w-0 break-words ${value === 'Not stated' ? 'text-slate-600' : 'font-semibold text-slate-900'}`}>{value}</span>
                </span>
            ))}
        </span>
    );
}
