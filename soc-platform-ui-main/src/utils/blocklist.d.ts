export type BlocklistFormat = 'plain' | 'fortigate' | 'cisco' | 'linux' | 'windows';
export const FORMATS: Record<BlocklistFormat, { label: string; note: string }>;
export function buildBlocklist(format: BlocklistFormat, addresses: string[]): string;
export function buildStix(items: { address: string; threat: string; source: string }[], now?: string): object;
