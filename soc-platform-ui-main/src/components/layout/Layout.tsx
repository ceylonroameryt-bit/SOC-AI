import React, { useState, useEffect, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import CollectionStatusBar from './CollectionStatusBar';
import SkipLink from './SkipLink';
import AccessibilityModal from './AccessibilityModal';
import { useAccessibility } from '../../context/AccessibilityContext';
import { API_BASE } from '../../config/api';

export const Layout: React.FC = () => {
    const { isModalOpen, setIsModalOpen } = useAccessibility();
    const menuRef = useRef<HTMLDialogElement>(null);
    const [isDemoEnabled, setIsDemoEnabled] = useState(false);

    useEffect(() => {
        fetch(`${API_BASE}/api/dashboard/snapshot`)
            .then(res => (res.ok ? res.json() : null))
            .then(s => {
                if (s?.environment?.isDemoEnabled) {
                    setIsDemoEnabled(true);
                }
            })
            .catch(() => {});
    }, []);

    return (
        <div className="flex h-screen bg-[#F3F9FF] text-slate-900 font-sans selection:bg-amber-50 selection:text-amber-700 overflow-hidden">
            {/* WCAG Skip Link */}
            <SkipLink />

            {/* Accessibility Modal */}
            <AccessibilityModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
            />

            {/* Left Sidebar (Desktop: Static, Mobile: Drawer) */}
            <div className="hidden lg:block h-full">
                <Sidebar />
            </div>

            {/* Mobile menu: a native modal dialog traps focus, closes on Escape and returns focus to the menu button */}
            <dialog
                ref={menuRef}
                aria-label="Menu"
                onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
                className="m-0 p-0 h-full max-h-none bg-white backdrop:bg-slate-900/40"
            >
                <Sidebar onClose={() => menuRef.current?.close()} />
            </dialog>

            {/* Right Main Column (TopBar + Workspace + CollectionStatusBar) */}
            <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-[#F3F9FF]">
                {/* 64px Top Bar */}
                <TopBar
                    onMenuToggle={() => menuRef.current?.showModal()}
                    isDemoEnabled={isDemoEnabled}
                />

                {/* Main Viewport Content Area */}
                <main
                    id="main-content"
                    role="main"
                    tabIndex={-1}
                    className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 relative custom-scrollbar focus:outline-none"
                >
                    <Outlet />
                </main>

                {/* Bottom Measured Collection Status Bar */}
                <CollectionStatusBar />
            </div>
        </div>
    );
};

export default Layout;
