import type { Band, Job, Layout } from '../domain/layout.ts';
import { decimal, number } from './ui.ts';

const namespace = 'http://www.w3.org/2000/svg';

function picture<K extends keyof SVGElementTagNameMap>(name: K, settings: Record<string, string | number>) {
  const node = document.createElementNS(namespace, name);
  for (const [key, value] of Object.entries(settings)) node.setAttribute(key, String(value));
  return node;
}

function rectangle(x: number, y: number, width: number, height: number, className: string) {
  return picture('rect', { x, y, width, height, class: className });
}

function ruler(x: number, y: number, label: string, size: number, vertical = false) {
  const text = picture('text', {
    x, y, 'text-anchor': 'middle', 'font-size': size, class: 'ruler-label',
    ...(vertical ? { transform: 'rotate(90 ' + x + ' ' + y + ')' } : {}),
  });
  text.textContent = label;
  return text;
}

function pattern(band: Band, job: Job, showBleed: boolean, index: number) {
  const { x, y, width, height } = band;
  const style = band.orientation === 'rotated' ? ' rotated-print' : '';
  const key = 'print-band-' + index;
  const tile = picture('pattern', {
    id: key, patternUnits: 'userSpaceOnUse', x, y,
    width: width + job.gutter, height: height + job.gutter,
  });
  if (showBleed) tile.append(rectangle(0, 0, width, height, 'piece-bleed'));
  const trimWidth = width - 2 * job.bleed;
  const trimHeight = height - 2 * job.bleed;
  const bleed = job.bleed;
  tile.append(rectangle(bleed, bleed, trimWidth, trimHeight, 'piece-trim' + style));
  if (trimWidth >= 15 && trimHeight >= 15) {
    const dot = Math.min(trimWidth, trimHeight) * .075;
    tile.append(
      picture('circle', { cx: bleed + trimWidth * .79, cy: bleed + trimHeight * .21, r: dot, class: 'piece-accent' + style }),
      rectangle(bleed + trimWidth * .14, bleed + trimHeight * .61, trimWidth * .48, trimHeight * .035, 'artwork-line' + style),
      rectangle(bleed + trimWidth * .14, bleed + trimHeight * .71, trimWidth * .34, trimHeight * .025, 'artwork-line light-line' + style),
    );
  }
  const printed = picture('rect', {
    x, y, width: band.columns * (width + job.gutter) - job.gutter,
    height: band.rows * (height + job.gutter) - job.gutter, fill: 'url(#' + key + ')',
  });
  return { tile, printed };
}

export function sheetDiagram(job: Job, layout: Layout, showBleed: boolean) {
  const width = job.stockWidth;
  const height = job.stockHeight;
  const inset = Math.max(width, height) * .095;
  const fontSize = Math.max(width, height) * .042;
  const svg = picture('svg', {
    viewBox: [-inset, -inset, width + inset * 2, height + inset * 2].join(' '),
    role: 'img', 'aria-label': decimal.format(width) + ' by ' + decimal.format(height) +
      ' millimeter sheet with ' + number.format(layout.pieces) + ' pieces',
  });
  const defs = picture('defs', {});
  svg.append(defs, rectangle(0, 0, width, height, 'paper-sheet'));
  const usableWidth = width - job.margin * 2;
  const usableHeight = height - job.margin * 2;
  if (job.margin && usableWidth > 0 && usableHeight > 0) {
    svg.append(rectangle(job.margin, job.margin, usableWidth, usableHeight, 'margin-box'));
  }
  layout.bands.forEach((band, index) => {
    const { tile, printed } = pattern(band, job, showBleed, index);
    defs.append(tile);
    svg.append(printed);
  });
  svg.append(
    ruler(width / 2, -fontSize * .85, decimal.format(width) + ' mm', fontSize),
    ruler(width + fontSize * .8, height / 2, decimal.format(height) + ' mm', fontSize, true),
  );
  return svg;
}
