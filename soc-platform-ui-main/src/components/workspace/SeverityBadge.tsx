import React from 'react';
import { normalizeSeverity, type SeverityLevel } from '../../types/intelligence';


interface SeverityBadgeProps {
    severity?: string | null;
    size?: 'sm' | 'md';
    className?: string;
}

const SEVERITY_STYLES: Record<SeverityLevel, string> = {
    Critical: 'bg-[#a81422] text-[#ffffff] border-[#a81422]',
    High: 'bg-[#ffedd5] text-[#9a3412] border-[#fdba74]',
    Medium: 'bg-[#fef9c3] text-[#713f12] border-[#fde047]',
    Low: 'bg-[#dbeafe] text-[#1e40af] border-[#bfdbfe]',
    Informational: 'bg-[#f1f5f9] text-[#475467] border-[#e2e8f0]',
};

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ severity, size = 'md', className = '' }) => {
    const level = normalizeSeverity(severity);

    const sizeClasses = size === 'sm' 
        ? 'px-2 py-0.5 text-[11px]' 
        : 'px-2.5 py-0.5 text-xs';

    return (
        <span
            className={`inline-flex items-center flex-shrink-0 font-semibold rounded-md border ${SEVERITY_STYLES[level]} ${sizeClasses} ${className}`}
        >
            <span className="sr-only">Severity: </span>{level}
        </span>
    );
};

export default SeverityBadge;
