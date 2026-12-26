import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertOctagon, AlertTriangle, AlignLeft, BarChart3, Newspaper, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAccessibility } from '../../context/AccessibilityContext';
import ReportButton from '../ui/ReportButton';

type Page = { label: string; path: string; aliases?: string[] };
const NAV = [
    { label: 'Today', short: 'Today', path: '/', aliases: ['/overview'], icon: AlignLeft },
    { label: 'News', short: 'News', path: '/intelligence', aliases: ['/news', '/global-news'], icon: Newspaper },
    { label: 'Vulnerabilities', short: 'Flaws', path: '/vulnerabilities', aliases: [], icon: AlertTriangle },
    { label: 'ATT&CK', short: 'ATT&CK', path: '/mitre', aliases: ['/mitre-news', '/mitre/news'], icon: BarChart3 },
    { label: 'Investigate', short: 'Search', path: '/investigate', aliases: ['/enrich'], icon: Search },
];
const MORE: Page[] = [
    { label: 'Critical threats', path: '/critical' },
    { label: 'Patches and IP lists', path: '/updates' },
    { label: 'Reports', path: '/reports' },
    { label: 'Feeds', path: '/sources' },
    { label: 'Settings', path: '/settings' },
];

const useActive = () => {
    const { pathname } = useLocation();
    const pages: Page[] = [...NAV, ...MORE];
    return pages.find(p => p.path === pathname || p.aliases?.includes(pathname));
};

export function TopBar({ isDemoEnabled }: { isDemoEnabled?: boolean }) {
    const navigate = useNavigate();
    const active = useActive();
    const { setIsModalOpen } = useAccessibility();
    const [query, setQuery] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);
    const moreRef = useRef<HTMLDivElement>(null);
    const closeMore = () => moreRef.current?.hidePopover();

    useEffect(() => {
        document.title = active ? `${active.label} | TacticLens` : 'TacticLens';
    }, [active]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                searchRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const search = (e: FormEvent) => {
        e.preventDefault();
        const q = query.trim();
        if (!q) return;
        const isIndicator = /^cve-/i.test(q) || /^\d{1,3}(\.\d{1,3}){3}$/.test(q) || /^[a-f0-9]{32,64}$/i.test(q);
        navigate(isIndicator ? `/investigate?ioc=${encodeURIComponent(q)}` : `/intelligence?q=${encodeURIComponent(q)}`);
    };

    return (
        <header className="h-16 flex-shrink-0 bg-white border-b border-sky-200 z-20">
            <div className="h-full max-w-7xl mx-auto px-4 lg:px-8 flex items-center gap-3 lg:gap-5">
                <Link to="/" className="flex items-center gap-2 text-lg font-bold text-blue-900 rounded-lg">
                    <svg viewBox="0 0 24 24" className="w-6 h-6 hidden lg:block" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" /><path d="M8 12v4M12 8v8M16 10v6" />
                    </svg>
                    TacticLens
                </Link>

                <nav aria-label="Main" className="hidden lg:block">
                    <ul className="flex gap-1">
                        {NAV.map(item => (
                            <li key={item.path}>
                                <Link to={item.path} aria-current={item === active ? 'page' : undefined}
                                    className={`flex items-center min-h-11 px-3 rounded-lg text-sm font-medium ${item === active ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-sky-50 hover:text-blue-800'}`}>
                                    {item.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="flex items-center justify-end gap-2 ml-auto">
                    {isDemoEnabled && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
                            <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />Demo data
                        </span>
                    )}
                    <form onSubmit={search} role="search" className="relative hidden md:block w-64 xl:w-72">
                        <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input ref={searchRef} type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search stories, CVEs and IP addresses (Ctrl+K)" placeholder="Search stories, CVEs, IPs" className="field w-full pl-9 !bg-[#F3F9FF]" />
                    </form>
                    {active?.path === '/' && <ReportButton label="Daily report" className="lg:hidden" />}
                    <button type="button" popoverTarget="more-menu" aria-label="More pages and settings" title="More pages and settings" className="btn-outline w-11 !px-0">
                        <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>
            </div>

            <div ref={moreRef} id="more-menu" popover="auto" className="m-0 inset-auto top-16 right-4 xl:right-[max(2rem,calc(50vw-38rem))] w-60 p-2 bg-white border border-sky-200 rounded-xl shadow-lg">
                <nav aria-label="More">
                    <ul>
                        {MORE.map(item => (
                            <li key={item.path}>
                                <Link to={item.path} onClick={closeMore} aria-current={item === active ? 'page' : undefined}
                                    className={`flex items-center min-h-11 px-3 rounded-lg text-sm ${item === active ? 'bg-blue-100 text-blue-900 font-semibold' : 'text-slate-700 hover:bg-sky-50'}`}>
                                    {item.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
                <button type="button" onClick={() => { closeMore(); setIsModalOpen(true); }} className="w-full text-left min-h-11 px-3 mt-1 border-t border-sky-100 text-sm text-slate-700 hover:bg-sky-50">Text size and contrast</button>
            </div>
        </header>
    );
}

/** Phone and tablet navigation, within thumb reach. */
export function BottomNav() {
    const active = useActive();
    return (
        <nav aria-label="Main" className="lg:hidden flex-shrink-0 bg-white border-t border-sky-200 pb-[env(safe-area-inset-bottom)]">
            <ul className="flex">
                {NAV.map(item => {
                    const Icon = item.icon;
                    return (
                        <li key={item.path} className="flex-1">
                            <Link to={item.path} aria-current={item === active ? 'page' : undefined}
                                className={`flex flex-col items-center justify-center gap-1 h-16 text-xs ${item === active ? 'text-blue-800 font-semibold' : 'text-slate-600'}`}>
                                <Icon className="w-5 h-5" aria-hidden="true" />{item.short}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

export default TopBar;
