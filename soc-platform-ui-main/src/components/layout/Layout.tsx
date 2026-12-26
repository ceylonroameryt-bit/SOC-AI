import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import TopBar, { BottomNav } from './TopBar';
import Sidebar from './Sidebar';
import SkipLink from './SkipLink';
import AccessibilityModal from './AccessibilityModal';
import { useAccessibility } from '../../context/AccessibilityContext';
import { API_BASE } from '../../config/api';

export const Layout: React.FC = () => {
    const { isModalOpen, setIsModalOpen } = useAccessibility();
    const { pathname } = useLocation();
    const [isDemoEnabled, setIsDemoEnabled] = useState(false);

    useEffect(() => {
        fetch(`${API_BASE}/api/dashboard/snapshot`)
            .then(res => (res.ok ? res.json() : null))
            .then(s => { if (s?.environment?.isDemoEnabled) setIsDemoEnabled(true); })
            .catch(() => {});
    }, []);

    // The page area scrolls, not the window, so a new page has to start at the top itself.
    useEffect(() => { document.getElementById('main-content')?.scrollTo(0, 0); }, [pathname]);

    return (
        <div className="flex flex-col h-dvh bg-[#F3F9FF] text-slate-900 font-sans overflow-hidden">
            <SkipLink />
            <AccessibilityModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
            <TopBar isDemoEnabled={isDemoEnabled} />
            <div className="flex flex-1 min-h-0">
                <Sidebar />
                <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden min-h-0 relative focus:outline-none">
                    <Outlet />
                </main>
            </div>
            <BottomNav />
        </div>
    );
};

export default Layout;
