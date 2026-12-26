import React from 'react';
import { Target, Newspaper, BookOpen, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader';

export const DetectionsHub: React.FC = () => {
    const sections = [
        {
            title: 'ATT&CK heatmap',
            description: 'Which attack techniques the news mentions most.',
            path: '/mitre',
            icon: Target
        },
        {
            title: 'News by technique',
            description: 'Articles grouped by the attack technique they mention.',
            path: '/mitre-news',
            icon: Newspaper
        },
        {
            title: 'Detection rules',
            description: 'Sigma and YARA rules you can copy.',
            path: '/rules',
            icon: BookOpen
        }
    ];

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <PageHeader title="Detections" note="Attack techniques seen in the news, and rules to detect them." />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {sections.map(s => {
                    const Icon = s.icon;
                    return (
                        <Link
                            key={s.path}
                            to={s.path}
                            className="bg-white border border-sky-100 rounded-2xl p-5 hover:border-[#2563EB] transition-all flex flex-col justify-between shadow-2xs group"
                        >
                            <div className="space-y-3">
                                <Icon className="w-5 h-5 text-blue-700" />
                                <h2 className="text-base font-semibold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                                    {s.title}
                                </h2>
                                <p className="text-xs text-[#64748B] leading-relaxed">
                                    {s.description}
                                </p>
                            </div>

                            <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#2563EB] font-medium">
                                <span>Open</span>
                                <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                            </div>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
};

export default DetectionsHub;
