import type { ReactNode } from 'react';

export default function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
                <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-blue-900">{title}</h1>
                {note && <p className="text-base text-slate-600 mt-1.5 max-w-3xl">{note}</p>}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{children}</div>}
        </header>
    );
}
