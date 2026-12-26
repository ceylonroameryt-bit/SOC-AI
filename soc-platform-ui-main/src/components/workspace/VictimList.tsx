export interface VictimItem {
    title: string;
    link: string;
    pubDate: string;
    victim?: { group: string; name: string };
}

const day = (d: string) => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date';

/** Ransomware gang claims as "who / which gang / when" rows. */
export default function VictimList({ items }: { items: VictimItem[] }) {
    return (
        <ul className="divide-y divide-sky-100">
            {items.map(v => (
                <li key={v.link}>
                    <a href={v.link} target="_blank" rel="noopener noreferrer" className="flex items-baseline justify-between gap-4 py-2.5 group">
                        <span className="min-w-0">
                            <span className="block text-sm font-medium text-slate-900 group-hover:text-blue-700 break-words">{v.victim?.name ?? v.title}</span>
                            {v.victim && <span className="block text-xs text-slate-600 mt-0.5">Claimed by {v.victim.group}</span>}
                        </span>
                        <span className="text-xs text-slate-500 whitespace-nowrap">{day(v.pubDate)}</span>
                    </a>
                </li>
            ))}
        </ul>
    );
}
