const shapes = {
  logo: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/>',
  folder: '<path d="M3 17V7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  save: '<path d="M4 3h13l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1Z"/><path d="M8 3v6h8V3M7 21v-7h10v7"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="2.5" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  'arrow-down': '<path d="M12 5v14m-5-5 5 5 5-5"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/>',
  pie: '<path d="M11 3a9 9 0 1 0 10 10H11V3Z"/><path d="M14 3.5V10h6.5A9.1 9.1 0 0 0 14 3.5Z"/>',
  spark: '<path d="M12 2 13.9 9.7 22 12l-8.1 2.3L12 22l-2-7.7L2 12l8-2.3L12 2Z"/>',
  upright: '<rect x="7" y="3" width="10" height="18" rx="1.5"/>',
  rotated: '<rect x="3" y="7" width="18" height="10" rx="1.5"/>',
  mixed: '<rect x="3" y="5" width="7" height="14" rx="1.5"/><rect x="13" y="9" width="8" height="6" rx="1.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20.5 14.1A8.5 8.5 0 1 1 9.9 3.5a6.6 6.6 0 0 0 10.6 10.6Z"/>',
  trash: '<path d="M4 7h16m-12 0V4h8v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/>',
};
export type IconName = keyof typeof shapes;

export function icon(name: IconName) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    shapes[name] + '</svg>';
}

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, content?: string) {
  const node = document.createElement(tag);
  node.className = name;
  if (content !== undefined) node.textContent = content;
  return node;
}

export function mark(name: IconName, className = '') {
  const node = element('span', className);
  node.innerHTML = icon(name);
  return node;
}

export function get<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing interface element: ' + id);
  return node as T;
}

export const number = new Intl.NumberFormat('en-US');
export const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
