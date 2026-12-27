export interface LogSource {
    system: string;
    name: string;
    days: number;
    limit: string;
    url: string;
    steps: string;
}
export const LOG_SOURCES: LogSource[];
export const SYSTEMS: string[];
export function logClock(systems: string[], startedAt: string, now: number): (LogSource & { losing: boolean; text: string })[];
