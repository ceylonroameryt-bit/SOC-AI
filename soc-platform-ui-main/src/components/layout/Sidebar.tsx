import { Link } from 'react-router-dom';
import { MAIN_PAGES, MORE_PAGES, useActivePage } from './navigation';

/** Every page in one list, on screens wide enough to keep it open. */
export default function Sidebar() {
    const active = useActivePage();
    return (
        <nav aria-label="All pages" className="hidden xl:block w-56 flex-shrink-0 overflow-y-auto bg-white border-r border-sky-200 p-3">
            {[MAIN_PAGES, MORE_PAGES].map((pages, i) => (
                <ul key={i} className={`space-y-1 ${i ? 'mt-3 pt-3 border-t border-sky-200' : ''}`}>
                    {pages.map(page => {
                        const Icon = page.icon;
                        return (
                            <li key={page.path}>
                                <Link to={page.path} aria-current={page === active ? 'page' : undefined}
                                    className={`flex items-center gap-3 min-h-11 px-3 rounded-lg text-sm ${page === active ? 'bg-blue-700 text-white font-semibold' : 'text-slate-700 hover:bg-sky-50 hover:text-blue-800'}`}>
                                    <Icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />{page.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            ))}
        </nav>
    );
}
