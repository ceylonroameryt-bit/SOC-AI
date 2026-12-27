import { timeLeft } from './caseFile.js';

// Default limits, read on the linked vendor pages on 27 December 2026. Some export steps come from other pages of the same vendor.
// Cases save the system names, so do not rename them.
export const LOG_SOURCES = [
    { system: 'Microsoft Entra ID (Free)', name: 'Entra sign-in and audit logs', days: 7, limit: '7 days', url: 'https://learn.microsoft.com/en-us/entra/identity/monitoring-health/reference-reports-data-retention', steps: 'Entra ID > Monitoring & health > Sign-in logs, then Download. Do the same for Audit logs.' },
    { system: 'Microsoft Entra ID (P1 or P2)', name: 'Entra sign-in and audit logs', days: 30, limit: '30 days', url: 'https://learn.microsoft.com/en-us/entra/identity/monitoring-health/reference-reports-data-retention', steps: 'Entra ID > Monitoring & health > Sign-in logs, then Download. Do the same for Audit logs.' },
    { system: 'Microsoft 365', name: 'Exchange message trace', days: 90, limit: '90 days', url: 'https://learn.microsoft.com/en-us/exchange/monitoring/trace-an-email-message/new-message-trace', steps: 'admin.exchange.microsoft.com > Mail flow > Message trace, then Export results. You can only search 10 days at a time.' },
    { system: 'Microsoft 365', name: 'Microsoft 365 audit log', days: 180, limit: '180 days', url: 'https://learn.microsoft.com/en-us/purview/audit-solutions-overview', steps: 'Search the audit log in the Microsoft Purview portal, then export the results to CSV. Audit (Premium) keeps Exchange, SharePoint, OneDrive and Entra records for 1 year.' },
    { system: 'Microsoft Defender XDR', name: 'Defender advanced hunting data', days: 30, limit: '30 days', url: 'https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-overview', steps: 'Run a query in advanced hunting, then Export. Some licences, such as Microsoft 365 E5, keep supported data for up to 90 days.' },
    { system: 'Google Workspace', name: 'Email log search', days: 30, limit: '30 days', url: 'https://knowledge.workspace.google.com/admin/reports/data-retention-and-lag-times', steps: 'Search for the affected messages in Email log search in the Admin console and save the results.' },
    // 6 months can be as short as 181 days
    { system: 'Google Workspace', name: 'User, admin, Drive and Gmail log events', days: 180, limit: '6 months', url: 'https://knowledge.workspace.google.com/admin/reports/data-retention-and-lag-times', steps: 'Reporting > Audit and investigation, choose the log, search, then Export all.' },
    { system: 'AWS', name: 'CloudTrail event history', days: 90, limit: '90 days', url: 'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html', steps: 'CloudTrail > Event history, then Download events. Repeat for every Region you use. It holds management events only, not data events.' },
    { system: 'Google Cloud', name: 'Logs in the _Default bucket', days: 30, limit: '30 days', url: 'https://docs.cloud.google.com/logging/quotas', steps: 'Logs Explorer > Actions > Download, up to 10,000 entries at a time. Copy larger sets to Cloud Storage. The _Required bucket keeps its logs for 400 days.' },
    { system: 'GitHub organisation', name: 'Organisation audit log', days: 180, limit: '180 days', url: 'https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization', steps: 'Organisation Settings > Logs > Audit log, then Export. It shows 3 months unless you search with a created date. GitHub’s page does not say how long Git events, such as clones, are kept, so save those first.' }
];

export const SYSTEMS = [...new Set(LOG_SOURCES.map(s => s.system))];

// Soonest first. Once the limit passes, events from the start go first and later ones follow daily.
export const logClock = (systems, startedAt, now) =>
    LOG_SOURCES.filter(s => systems.includes(s.system))
        .sort((a, b) => a.days - b.days)
        .map(s => {
            const { overdue, text } = timeLeft(startedAt, s.days * 24, now);
            return { ...s, losing: overdue, text: overdue ? 'First events probably deleted' : text };
        });
