import { AlertTriangle, AlignLeft, BarChart3, BookOpen, Bot, FileText, FolderLock, Newspaper, Radio, Search, Settings, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useLocation } from 'react-router-dom';

export type Page = { label: string; short?: string; path: string; aliases?: string[]; icon: LucideIcon };

export const MAIN_PAGES: Page[] = [
    { label: 'Today', path: '/', aliases: ['/overview'], icon: AlignLeft },
    { label: 'News', path: '/intelligence', aliases: ['/news', '/global-news'], icon: Newspaper },
    { label: 'Vulnerabilities', short: 'Flaws', path: '/vulnerabilities', icon: AlertTriangle },
    { label: 'ATT&CK', path: '/mitre', aliases: ['/mitre-news', '/mitre/news'], icon: BarChart3 },
    { label: 'Investigate', short: 'Search', path: '/investigate', aliases: ['/enrich'], icon: Search },
];
export const MORE_PAGES: Page[] = [
    { label: 'AI threats', path: '/ai-threats', icon: Bot },
    { label: 'Cases', path: '/cases', icon: FolderLock },
    { label: 'Patches and IP lists', path: '/updates', icon: ShieldCheck },
    { label: 'Detection rules', path: '/rules', icon: BookOpen },
    { label: 'Reports', path: '/reports', aliases: ['/ai'], icon: FileText },
    { label: 'Feeds', path: '/sources', icon: Radio },
    { label: 'Settings', path: '/settings', icon: Settings },
];

export const useActivePage = () => {
    const { pathname } = useLocation();
    return [...MAIN_PAGES, ...MORE_PAGES].find(p => p.path === pathname || p.aliases?.includes(pathname));
};
