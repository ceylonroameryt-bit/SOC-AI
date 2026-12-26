export const saveFile = (name: string, content: BlobPart, type: string) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
};

// Leading = + - @ would run as a formula when the file is opened in a spreadsheet
const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
export const saveCsv = (name: string, head: string[], rows: unknown[][]) =>
    saveFile(`${name}-${new Date().toISOString().slice(0, 10)}.csv`, '\uFEFF' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv');
