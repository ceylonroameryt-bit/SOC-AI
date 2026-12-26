import React, { useState } from 'react';
import { FileDown, CheckCircle2 } from 'lucide-react';
import { API_BASE } from '../config/api';
import PageHeader from '../components/layout/PageHeader';

export const ReportsHub: React.FC = () => {
    const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);
    const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

    const handleDownload = async (url: string, filename: string, key: string) => {
        setDownloadingFormat(key);
        setDownloadSuccess(null);
        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error('Download failed');
            const blob = await res.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(blobUrl);
            setDownloadSuccess(key);
            setTimeout(() => setDownloadSuccess(null), 3000);
        } catch (err) {
            console.error('Download error:', err);
        } finally {
            setDownloadingFormat(null);
        }
    };

    const dateStr = new Date().toISOString().split('T')[0];

    const reportCards = [
        {
            title: 'Daily report (PDF)',
            description: 'The main threats of the day, ready to print or share.',
            buttonText: 'Download PDF',
            formatKey: 'daily-pdf',
            filename: `no-entry-daily-report-${dateStr}.pdf`,
            endpoint: `${API_BASE}/api/reports/daily?format=pdf`
        },
        {
            title: 'Daily report (Word)',
            description: 'The same report as a Word file you can edit.',
            buttonText: 'Download DOCX',
            formatKey: 'daily-docx',
            filename: `no-entry-daily-report-${dateStr}.docx`,
            endpoint: `${API_BASE}/api/reports/daily?format=docx`
        },
        {
            title: 'Malicious IPs (STIX 2.1)',
            description: 'The current IP list in STIX format, for security tools that import it.',
            buttonText: 'Export STIX 2.1',
            formatKey: 'threats-stix',
            filename: `no-entry-threats-stix2-${dateStr}.json`,
            endpoint: `${API_BASE}/api/reports/export/threats?format=stix`
        },
        {
            title: 'Malicious IPs (CSV)',
            description: 'The current IP list as a spreadsheet.',
            buttonText: 'Export CSV',
            formatKey: 'threats-csv',
            filename: `no-entry-threats-${dateStr}.csv`,
            endpoint: `${API_BASE}/api/reports/export/threats?format=csv`
        },
        {
            title: 'News articles (CSV)',
            description: 'Articles with date, source and severity, as a spreadsheet.',
            buttonText: 'Export News CSV',
            formatKey: 'news-csv',
            filename: `no-entry-news-${dateStr}.csv`,
            endpoint: `${API_BASE}/api/reports/export/news?format=csv`
        },
        {
            title: 'News articles (JSON)',
            description: 'The same articles as JSON, for scripts.',
            buttonText: 'Export JSON',
            formatKey: 'news-json',
            filename: `no-entry-news-${dateStr}.json`,
            endpoint: `${API_BASE}/api/reports/export/news?format=json`
        }
    ];

    return (
        <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto w-full">
            <PageHeader title="Reports" note="Download today's summary, or the raw data for your own tools." />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {reportCards.map(card => {
                    const isDownloading = downloadingFormat === card.formatKey;
                    const isSuccess = downloadSuccess === card.formatKey;

                    return (
                        <div
                            key={card.formatKey}
                            className="bg-white border border-sky-100 rounded-2xl p-5 flex flex-col justify-between"
                        >
                            <div className="space-y-2.5">
                                                                <h2 className="text-base font-semibold text-[#0F172A] leading-snug">
                                    {card.title}
                                </h2>
                                <p className="text-xs text-[#64748B] leading-relaxed">
                                    {card.description}
                                </p>
                            </div>

                            <div className="mt-5 pt-3 border-t border-[#F1F5F9]">
                                <button
                                    onClick={() => handleDownload(card.endpoint, card.filename, card.formatKey)}
                                    disabled={isDownloading}
                                    className="w-full py-2 px-3 rounded-md bg-[#2563EB] hover:bg-[#0554D0] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB] disabled:opacity-50"
                                >
                                    {isSuccess ? (
                                        <>
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            <span>Downloaded</span>
                                        </>
                                    ) : (
                                        <>
                                            <FileDown className={`w-3.5 h-3.5 ${isDownloading ? 'animate-bounce' : ''}`} />
                                            <span>{isDownloading ? 'Preparing…' : card.buttonText}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default ReportsHub;
