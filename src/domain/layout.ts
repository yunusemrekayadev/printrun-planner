export const numericFields = [
  'stockWidth', 'stockHeight', 'trimWidth', 'trimHeight', 'bleed', 'gutter', 'margin', 'quantity',
] as const;
export type NumericField = typeof numericFields[number];
export type Job = { name: string } & Record<NumericField, number>;
export type Orientation = 'upright' | 'rotated';
export type Method = Orientation | 'mixed';
export type Choice = Method | 'best';
export const methods = ['upright', 'rotated', 'mixed'] as const;

export const initialJob: Job = {
  name: 'Postcard run', stockWidth: 320, stockHeight: 450, trimWidth: 105, trimHeight: 148,
  bleed: 3, gutter: 2, margin: 5, quantity: 250,
};

export const stockSizes = [
  { id: 'sra3', label: 'SRA3', width: 320, height: 450 },
  { id: 'a3', label: 'A3', width: 297, height: 420 },
  { id: 'a4', label: 'A4', width: 210, height: 297 },
  { id: 'tabloid', label: 'Tabloid', width: 279.4, height: 431.8 },
  { id: 'letter', label: 'US Letter', width: 215.9, height: 279.4 },
] as const;

export const fieldSpec: Record<NumericField, { min: number; max: number; label: string }> = {
  stockWidth: { min: 10, max: 2000, label: 'Stock width' },
  stockHeight: { min: 10, max: 2000, label: 'Stock height' },
  trimWidth: { min: 5, max: 1500, label: 'Trim width' },
  trimHeight: { min: 5, max: 1500, label: 'Trim height' },
  bleed: { min: 0, max: 50, label: 'Bleed' },
  gutter: { min: 0, max: 100, label: 'Gutter' },
  margin: { min: 0, max: 200, label: 'Edge margin' },
  quantity: { min: 1, max: 1000000, label: 'Run quantity' },
};

type Invalid = { ok: false; field: NumericField | 'name'; issue: string };
export function validateJob(value: unknown): { ok: true; job: Job } | Invalid {
  const input = typeof value === 'object' && value !== null ? value as Partial<Job> : {};
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 80 || [...name].some((char) => char.charCodeAt(0) < 32)) {
    return { ok: false, field: 'name', issue: 'Enter a job name of 1–80 characters.' };
  }
  const job = { name } as Job;
  for (const field of numericFields) {
    const item = input[field];
    const { min, max, label } = fieldSpec[field];
    const scaled = typeof item === 'number' && Number.isFinite(item) ? item * (field === 'quantity' ? 1 : 100) : NaN;
    if (item === undefined || item < min || item > max || !Number.isFinite(scaled) ||
        Math.abs(scaled - Math.round(scaled)) > 0.000001) {
      const units = field === 'quantity' ? ' pieces as a whole number' : ' mm, with up to two decimals';
      return { ok: false, field, issue: label + ' must be ' + min + '–' + max + units + '.' };
    }
    job[field] = item;
  }
  return { ok: true, job };
}

export type Band = {
  orientation: Orientation;
  columns: number;
  rows: number;
  x: number;
  y: number;
  width: number;
  height: number;
};
export type Layout = {
  method: Method;
  bands: Band[];
  pieces: number;
  sheets: number | null;
  extraPieces: number;
  fullSheetWaste: number | null;
  runWaste: number | null;
};
export type Plan = { layouts: Record<Method, Layout>; best: Method };

type Grid = { orientation: Orientation; width: number; height: number; columns: number; rows: number };
const mm = (units: number) => units / 100;
const hundredths = (value: number) => Math.round(value * 100);

function count(available: number, span: number, gutter: number) {
  return Math.max(0, Math.floor((available + gutter) / (span + gutter)));
}

function arrangement(job: Job, method: Method, upright: Grid, rotated: Grid, uprightRows: number, rotatedRows: number): Layout {
  const gutter = hundredths(job.gutter);
  const active = [{ ...upright, rows: uprightRows }, { ...rotated, rows: rotatedRows }]
    .filter(({ columns, rows }) => columns > 0 && rows > 0);
  const totalHeight = active.reduce((sum, { rows, height }) => sum + rows * (height + gutter), -gutter);
  let offset = (hundredths(job.stockHeight) - totalHeight) / 2;
  const bands = active.map(({ orientation, rows, columns, width, height }): Band => {
    const across = columns * (width + gutter) - gutter;
    const band = { orientation, columns, rows, x: mm((hundredths(job.stockWidth) - across) / 2), y: mm(offset),
      width: mm(width), height: mm(height) };
    offset += rows * (height + gutter);
    return band;
  });
  const pieces = bands.reduce((sum, band) => sum + band.columns * band.rows, 0);
  const sheets = pieces ? Math.ceil(job.quantity / pieces) : null;
  const printedArea = job.trimWidth * job.trimHeight;
  const stockArea = job.stockWidth * job.stockHeight;
  return {
    method, bands, pieces, sheets, extraPieces: sheets ? sheets * pieces - job.quantity : 0,
    fullSheetWaste: pieces ? Math.max(0, 1 - pieces * printedArea / stockArea) : null,
    runWaste: sheets ? Math.max(0, 1 - job.quantity * printedArea / (sheets * stockArea)) : null,
  };
}

export function planLayouts(job: Job): Plan {
  const width = hundredths(job.stockWidth - 2 * job.margin);
  const height = hundredths(job.stockHeight - 2 * job.margin);
  const gutter = hundredths(job.gutter);
  const pieceWidth = hundredths(job.trimWidth + 2 * job.bleed);
  const pieceHeight = hundredths(job.trimHeight + 2 * job.bleed);
  const grid = (orientation: Orientation, w: number, h: number): Grid => {
    const columns = count(width, w, gutter);
    return { orientation, width: w, height: h, columns, rows: columns ? count(height, h, gutter) : 0 };
  };
  const upright = grid('upright', pieceWidth, pieceHeight);
  const rotated = grid('rotated', pieceHeight, pieceWidth);
  const layouts: Record<Method, Layout> = {
    upright: arrangement(job, 'upright', upright, rotated, upright.rows, 0),
    rotated: arrangement(job, 'rotated', upright, rotated, 0, rotated.rows),
    mixed: arrangement(job, 'mixed', upright, rotated, 0, 0),
  };

  let bestMixed = 0;
  let rowCounts: [number, number] = [0, 0];
  if (rotated.columns) {
    for (let first = 1; first <= upright.rows; first += 1) {
      const second = count(height - first * (pieceHeight + gutter), pieceWidth, gutter);
      const pieces = upright.columns * first + rotated.columns * second;
      if (second > 0 && pieces > bestMixed) {
        bestMixed = pieces;
        rowCounts = [first, second];
      }
    }
  }
  if (bestMixed) layouts.mixed = arrangement(job, 'mixed', upright, rotated, ...rowCounts);
  const best = methods.reduce((winner, method) => layouts[method].pieces > layouts[winner].pieces ? method : winner);
  return { layouts, best };
}

export function stockLabel(job: Job) {
  return stockSizes.find(({ width, height }) => width === job.stockWidth && height === job.stockHeight)?.label ?? 'Custom stock';
}

export function choiceIsValid(value: unknown): value is Choice {
  return value === 'best' || methods.some((method) => method === value);
}
