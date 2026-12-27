export interface CaseEntry {
    at: string;
    type: 'report' | 'incident' | 'note' | 'evidence' | 'aware' | 'logs';
    data: Record<string, string>;
    prev: string;
    hash: string;
}
export type CaseFile = CaseEntry[];
export function sha256(bytes: BufferSource): Promise<string>;
export function createEntry(type: CaseEntry['type'], data: Record<string, string>, prev?: string): Promise<CaseEntry>;
export function verifyCase(entries: CaseFile): Promise<boolean>;
export function finalHash(entries: CaseFile): string;
export function caseId(entries: CaseFile): string;
export function exportCase(entries: CaseFile): string;
export function parseCase(text: string): CaseFile;
export function loadCases(): CaseFile[];
export function addCase(entries: CaseFile): void;
export function deleteCase(id: string): void;
export function appendEntry(id: string, type: CaseEntry['type'], data: Record<string, string>): Promise<void>;
export const DEADLINES: { ref: string; what: string; hours: number; limit: string }[];
export function timeLeft(awareAt: string, hours: number, now: number): { overdue: boolean; text: string };
