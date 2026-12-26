import { useState } from 'react';

/** Copies text and says so, or says that the browser blocked it. */
export default function CopyButton({ label, about, getText, className = 'btn-outline' }: { label: string; about?: string; getText: () => string; className?: string }) {
    const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(getText());
            setState('done');
        } catch {
            setState('failed');
        }
        setTimeout(() => setState('idle'), 2500);
    };
    return (
        <button type="button" onClick={copy} className={className}>
            <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? 'Copy was blocked' : label}</span>
            {about && <span className="sr-only">: {about}</span>}
        </button>
    );
}
