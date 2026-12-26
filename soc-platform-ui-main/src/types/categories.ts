import React from 'react';
import {
    Layers,
    ShieldAlert,
    Bug,
    Mail,
    Terminal,
    Cloud,
    Database,
    Link2,
    Zap,
    Newspaper,
    UserX,
    Bot,
    Scale,
} from 'lucide-react';

export interface CategoryItem {
    id: string;
    displayName: string;
    shortName: string;
    icon: React.ComponentType<{ className?: string }>;
    description: string;
}

export const CATEGORY_DEFINITIONS: CategoryItem[] = [
    {
        id: 'all',
        displayName: 'All intelligence',
        shortName: 'All Intel',
        icon: Layers,
        description: 'Comprehensive cross-category threat intelligence coverage and multi-source telemetry.',
    },
    {
        id: 'ransomware-extortion',
        displayName: 'Ransomware',
        shortName: 'Ransomware',
        icon: ShieldAlert,
        description: 'Extortion operations, victim publications, ransomware variants, and double-extortion campaigns.',
    },
    {
        id: 'vuln-disclosure',
        displayName: 'Vulnerabilities',
        shortName: 'Vulnerabilities',
        icon: Bug,
        description: 'Zero-day exploits, CISA KEV entries, critical security advisories, and patch disclosures.',
    },
    {
        id: 'phishing-social-engineering',
        displayName: 'Phishing and scams',
        shortName: 'Phishing',
        icon: Mail,
        description: 'Adversary-in-the-Middle (AiTM), credential harvesting, business email compromise, and social engineering.',
    },
    {
        id: 'malware',
        displayName: 'Malware',
        shortName: 'Malware',
        icon: Terminal,
        description: 'Infostealers, loaders, rootkits, botnets, and emerging commodity malware families.',
    },
    {
        id: 'cloud-identity-attacks',
        displayName: 'Cloud and identity',
        shortName: 'Cloud & Identity',
        icon: Cloud,
        description: 'IAM token compromises, cloud infrastructure misconfigurations, and SaaS persistence techniques.',
    },
    {
        id: 'breaches-data-exposure',
        displayName: 'Data breaches',
        shortName: 'Data breaches',
        icon: Database,
        description: 'Exposed databases, customer record leaks, credential dumps, and unauthorized exfiltration.',
    },
    {
        id: 'supply-chain-attacks',
        displayName: 'Supply chain',
        shortName: 'Supply chain',
        icon: Link2,
        description: 'Open-source package tampering, third-party vendor compromises, and build pipeline attacks.',
    },
    {
        id: 'ddos-service-disruption',
        displayName: 'Outages and DDoS',
        shortName: 'DDoS & disruption',
        icon: Zap,
        description: 'Volumetric distributed denial-of-service, DNS amplification, and critical infrastructure disruption.',
    },
    {
        id: 'threat-actors-campaigns',
        displayName: 'Hackers and attacks',
        shortName: 'Hackers',
        icon: UserX,
        description: 'Hacking groups, attack campaigns, arrests and charges.',
    },
    {
        id: 'ai-security',
        displayName: 'AI',
        shortName: 'AI',
        icon: Bot,
        description: 'Attacks that use AI, and the security of AI systems.',
    },
    {
        id: 'policy-privacy',
        displayName: 'Law and privacy',
        shortName: 'Law and privacy',
        icon: Scale,
        description: 'Laws, court cases, regulation, privacy and digital rights.',
    },
    {
        id: 'general-security-news',
        displayName: 'Other news',
        shortName: 'General security',
        icon: Newspaper,
        description: 'Industry developments, defensive research, regulatory directives, and global cyber diplomacy.',
    },
];
