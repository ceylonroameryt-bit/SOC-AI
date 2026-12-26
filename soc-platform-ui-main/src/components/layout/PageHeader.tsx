import type { ReactNode } from 'react';

export default function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
                {note && <p className="text-sm text-slate-600 mt-1 max-w-3xl">{note}</p>}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
        </header>
    );
}
