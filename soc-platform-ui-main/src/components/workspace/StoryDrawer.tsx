import { useEffect, type ComponentProps } from 'react';
import ReportDetailPanel from './ReportDetailPanel';

/** The article panel, sliding over the page. Escape or a press outside closes it. */
export default function StoryDrawer(props: ComponentProps<typeof ReportDetailPanel>) {
    const { onClose } = props;
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    return (
        <div className="fixed inset-0 !mt-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Article details">
            <div className="fixed inset-0 bg-slate-900/50" onClick={onClose} aria-hidden="true" />
            <div className="relative w-full max-w-xl bg-white h-full shadow-md z-10 flex flex-col border-l border-sky-100">
                <ReportDetailPanel {...props} />
            </div>
        </div>
    );
}
