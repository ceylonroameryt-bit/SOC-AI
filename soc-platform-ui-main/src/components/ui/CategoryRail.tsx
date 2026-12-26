import type { ComponentType } from 'react';

export type RailItem = { id: string; label: string; icon: ComponentType<{ className?: string }>; count: number };

/** Category filter: a column beside the list on wide screens, a scrolling row above it on small ones. */
export default function CategoryRail({ items, value, onChange }: { items: RailItem[]; value: string; onChange: (id: string) => void }) {
    return (
        <div role="group" aria-label="Choose a category" className="flex lg:flex-col gap-2 lg:gap-0.5 overflow-x-auto max-lg:p-1 max-lg:-m-1 lg:p-2 lg:bg-white lg:border lg:border-sky-200 lg:rounded-2xl lg:sticky lg:top-4">
            {items.map(({ id, label, icon: Icon, count }) => (
                <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}
                    className={`min-h-11 lg:min-h-9 px-3 lg:px-2.5 flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-lg text-sm max-lg:border ${id === value ? 'bg-blue-700 border-blue-700 text-white font-semibold' : 'max-lg:bg-white border-sky-200 text-slate-900 hover:bg-sky-50'}`}>
                    <Icon className={`w-4 h-4 flex-shrink-0 max-lg:hidden ${id === value ? '' : 'text-blue-700'}`} aria-hidden="true" />
                    {label} <span className={`lg:ml-auto font-normal ${id === value ? 'text-white' : 'text-slate-600'}`}>{count}</span>
                </button>
            ))}
        </div>
    );
}
