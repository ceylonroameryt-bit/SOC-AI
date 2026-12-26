import React, { useEffect } from 'react';
import { BookOpen, Bug, FileText, Flame, LayoutDashboard, Network, Newspaper, Radio, Search, Settings, Shield, ShieldCheck, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

interface SidebarProps {
    onClose?: () => void;
}

const NAV_ITEMS = [
    { label: 'Overview', path: '/', aliases: ['/overview'], icon: LayoutDashboard },
    { label: 'News', path: '/intelligence', aliases: ['/news', '/global-news'], icon: Newspaper },
    { label: 'Critical threats', path: '/critical', aliases: [], icon: Flame },
    { label: 'Patches and IPs', path: '/updates', aliases: [], icon: ShieldCheck },
    { label: 'Vulnerabilities', path: '/vulnerabilities', aliases: [], icon: Bug },
    { label: 'Indicator lookup', path: '/investigate', aliases: ['/enrich'], icon: Search },
    { label: 'ATT&CK heatmap', path: '/mitre', aliases: ['/mitre-news', '/mitre/news'], icon: Network },
    { label: 'Detection rules', path: '/rules', aliases: ['/detections'], icon: BookOpen },
    { label: 'Reports', path: '/reports', aliases: ['/ai'], icon: FileText },
    { label: 'Sources', path: '/sources', aliases: [], icon: Radio },
    { label: 'Settings', path: '/settings', aliases: [], icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({ onClose }) => {
    const { pathname } = useLocation();
    const active = NAV_ITEMS.find(item => item.path === pathname || item.aliases.includes(pathname));

    useEffect(() => {
        document.title = active ? `${active.label} | TacticLens` : 'TacticLens';
    }, [active]);

    return (
        <div className="w-60 h-full bg-white border-r border-sky-100 flex flex-col">
            <div className="h-16 pl-5 pr-2 flex items-center justify-between flex-shrink-0">
                <Link to="/" onClick={onClose} className="flex items-center gap-2.5 text-base font-semibold text-slate-900 rounded-lg">
                    <Shield className="w-5 h-5 text-blue-700" aria-hidden="true" />
                    TacticLens
                </Link>
                {onClose && (
                    <button type="button" onClick={onClose} aria-label="Close menu" className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-600 hover:bg-sky-50">
                        <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                )}
            </div>

            <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
                <ul className="space-y-1">
                    {NAV_ITEMS.map(item => {
                        const Icon = item.icon;
                        const isActive = item === active;
                        return (
                            <li key={item.path}>
                                <Link
                                    to={item.path}
                                    onClick={onClose}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`flex items-center gap-3 min-h-11 px-3 rounded-lg text-sm transition-colors ${
                                        isActive ? 'bg-blue-100 text-blue-900 font-semibold' : 'text-slate-700 hover:bg-sky-50 hover:text-blue-800'
                                    }`}
                                >
                                    <Icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                                    {item.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
        </div>
    );
};

export default Sidebar;
