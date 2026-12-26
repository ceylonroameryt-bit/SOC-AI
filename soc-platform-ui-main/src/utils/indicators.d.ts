export type Indicator = { value: string; type: 'ip' | 'domain' | 'hash' | 'cve'; label: string };
export function findIndicators(text: string): Indicator[];
