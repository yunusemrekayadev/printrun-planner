import { methods, type Job, type Method, type Plan } from './layout.ts';

export function csvCell(value: string | number) {
  let content = String(value);
  if (typeof value === 'string' && /^\s*[=+\-@]/u.test(content)) content = "'" + content;
  return '"' + content.replaceAll('"', '""') + '"';
}

export function createCsv(job: Job, plan: Plan, selected: Method) {
  const headers = [
    'Job', 'Layout', 'Selected', 'Stock width (mm)', 'Stock height (mm)', 'Trim width (mm)', 'Trim height (mm)',
    'Bleed (mm)', 'Gutter (mm)', 'Margin (mm)', 'Run quantity', 'Pieces per sheet', 'Sheets required',
    'Spare pieces', 'Full-sheet trim waste (%)', 'Run trim waste (%)',
  ];
  const percent = (value: number | null) => value === null ? '' : (value * 100).toFixed(2);
  const rows = methods.map((method) => {
    const layout = plan.layouts[method];
    return [job.name, method, method === selected ? 'Yes' : 'No', job.stockWidth, job.stockHeight, job.trimWidth,
      job.trimHeight, job.bleed, job.gutter, job.margin, job.quantity, layout.pieces, layout.sheets ?? '',
      layout.extraPieces, percent(layout.fullSheetWaste), percent(layout.runWaste)];
  });
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function csvFilename(name: string) {
  const slug = name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return 'printrun-' + (slug || 'layout') + '.csv';
}
