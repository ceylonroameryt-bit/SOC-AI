import { useState } from 'react';
import { API_BASE } from '../../config/api';
import { saveFile } from '../../utils/download';

export default function ReportButton({ label, className = '' }: { label: string; className?: string }) {
    const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
    const download = async () => {
        setState('busy');
        try {
            const res = await fetch(`${API_BASE}/api/reports/daily`);
            if (!res.ok) throw new Error(String(res.status));
            saveFile(`tacticlens-daily-report-${new Date().toISOString().slice(0, 10)}.pdf`, await res.blob(), 'application/pdf');
            setState('idle');
        } catch (err) {
            console.error('Daily report:', err);
            setState('failed');
        }
    };
    return (
        <button type="button" onClick={download} disabled={state === 'busy'} className={`btn-primary ${className}`}>
            <span aria-live="polite">{state === 'busy' ? 'Preparing…' : state === 'failed' ? 'Failed, try again' : label}</span>
        </button>
    );
}
