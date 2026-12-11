import '@fontsource-variable/dm-sans/wght.css';
import '@fontsource-variable/manrope/wght.css';
import './styles.css';
import { csvFilename, createCsv } from './domain/csv.ts';
import {
  fieldSpec, initialJob, methods, numericFields, planLayouts, stockLabel, stockSizes, validateJob,
  type Choice, type Job, type Layout, type Method,
} from './domain/layout.ts';
import { draftStore, type Draft } from './data/drafts.ts';
import { oppositeTheme, readTheme, resolveTheme, themeKey, type Theme } from './domain/theme.ts';
import { sheetDiagram } from './presentation/sheet.ts';
import { decimal, element, get, icon, mark, number, percent, type IconName } from './presentation/ui.ts';

const form = get<HTMLFormElement>('job-form');
const nameField = get<HTMLInputElement>('name');
const stock = get<HTMLSelectElement>('stock');
const fields = Object.fromEntries(numericFields.map((id) => [id, get<HTMLInputElement>(id)])) as
  Record<typeof numericFields[number], HTMLInputElement>;
const saveButton = get<HTMLButtonElement>('save');
const exportButton = get<HTMLButtonElement>('export');
const autoButton = get<HTMLButtonElement>('auto');
const bleedToggle = get<HTMLInputElement>('bleed-toggle');
const dialog = get<HTMLDialogElement>('draft-dialog');
const choices = get('choices');
const feedback = get('feedback');
const draftList = get('draft-list');
const store = draftStore();
const labels: Record<Method, string> = { upright: 'Upright', rotated: 'Rotated', mixed: 'Mixed rows' };
const ui = {
  pieces: get('metric-pieces'), orientation: get('metric-orientation'), sheets: get('metric-sheets'),
  spare: get('metric-extra'), waste: get('metric-waste'), runWaste: get('metric-run-waste'),
  paper: get('sheet-stock'), sheet: get('sheet'), tag: get('artboard-label'), caption: get('preview-summary'),
  noFit: get('no-fit'), fieldError: get('field-error'), state: get('draft-state'), status: get('draft-status'),
};
let mode: Choice = 'best';
let captured: Draft | null = null;
let revision = 0;
let busy = false;
let dirty = false;
let messageTimer: ReturnType<typeof setTimeout> | undefined;

for (const placeholder of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  placeholder.innerHTML = icon(placeholder.dataset.icon as IconName);
}

const themeToggle = get<HTMLButtonElement>('theme-toggle');
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
function storedTheme() {
  try { return readTheme(localStorage.getItem(themeKey)); } catch { return null; }
}
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  if (themeColor) themeColor.content = theme === 'dark' ? '#0c1310' : '#f2f5f0';
  const label = 'Switch to ' + oppositeTheme(theme) + ' theme';
  themeToggle.setAttribute('aria-label', label);
  themeToggle.title = label;
}
applyTheme(resolveTheme(storedTheme(), systemDark.matches));
themeToggle.addEventListener('click', () => {
  const next = oppositeTheme(resolveTheme(document.documentElement.dataset.theme, systemDark.matches));
  applyTheme(next);
  try { localStorage.setItem(themeKey, next); } catch { /* the theme still applies for this visit */ }
});
systemDark.addEventListener('change', (event) => {
  if (!storedTheme()) applyTheme(event.matches ? 'dark' : 'light');
});
window.addEventListener('storage', (event) => {
  if (event.key === themeKey || event.key === null) applyTheme(resolveTheme(storedTheme(), systemDark.matches));
});

for (const field of numericFields) {
  fields[field].min = String(fieldSpec[field].min);
  fields[field].max = String(fieldSpec[field].max);
}
stock.replaceChildren(...stockSizes.map(({ id, label, width, height }) =>
  new Option(label + ' · ' + decimal.format(width) + ' × ' + decimal.format(height) + ' mm', id)),
new Option('Custom stock', 'custom'));

function notify(message: string, problem = false) {
  clearTimeout(messageTimer);
  feedback.textContent = message;
  feedback.classList.toggle('problem', problem);
  feedback.classList.toggle('visible', !!message);
  if (message && !problem) messageTimer = setTimeout(() => {
    feedback.classList.remove('visible');
    feedback.textContent = '';
  }, 4500);
}

function read() {
  const numbers = Object.fromEntries(numericFields.map((key) => [key, fields[key].valueAsNumber]));
  return validateJob({ name: nameField.value, ...numbers });
}

function setStatus() {
  ui.state.dataset.saved = String(!!captured && !dirty);
  ui.status.textContent = captured ? dirty ? 'Unsaved changes' : 'Saved on this device' : 'Unsaved layout';
}

function edit() {
  revision += 1;
  dirty = true;
  setStatus();
  render();
}

function loadJob(job: Job, choice: Choice, draft: Draft | null) {
  revision += 1;
  captured = draft;
  mode = choice;
  dirty = false;
  nameField.value = job.name;
  for (const key of numericFields) fields[key].value = String(job[key]);
  stock.value = stockSizes.find(({ width, height }) => width === job.stockWidth && height === job.stockHeight)?.id ?? 'custom';
  setStatus();
  render();
}

function compareText(layout: Layout) {
  if (!layout.pieces) return layout.method === 'mixed' ? 'No mixed layout fits' : 'No pieces fit';
  return layout.bands.map(({ columns, rows }) => columns + ' × ' + rows).join(' + ') +
    ' · ' + number.format(layout.sheets ?? 0) + (layout.sheets === 1 ? ' sheet' : ' sheets');
}

const comparison = new Map(methods.map((method) => {
  const button = element('button', 'option-card');
  button.type = 'button';
  button.dataset.method = method;
  const title = element('span', 'card-title');
  const inline = element('span', 'option-name', labels[method]);
  const badge = element('span', 'best-badge', 'Best yield');
  const result = element('span', 'option-result');
  const detail = element('span', 'option-detail');
  title.append(mark(method, 'option-icon'), inline, badge);
  button.append(title, result, detail);
  choices.append(button);
  return [method, { button, badge, result, detail }] as const;
}));

function render() {
  const value = read();
  const invalid = value.ok ? null : value.field;
  for (const item of [nameField, ...Object.values(fields)]) {
    if (item.id === invalid) item.setAttribute('aria-invalid', 'true');
    else item.removeAttribute('aria-invalid');
    const base = ['bleed', 'gutter', 'margin'].includes(item.id) ? ['allowance-help'] : [];
    if (item.id === invalid) base.push('field-error');
    if (base.length) item.setAttribute('aria-describedby', base.join(' '));
    else item.removeAttribute('aria-describedby');
  }
  ui.fieldError.hidden = value.ok;
  ui.fieldError.textContent = value.ok ? '' : value.issue;
  saveButton.disabled = busy || !value.ok;
  exportButton.disabled = !value.ok;
  autoButton.setAttribute('aria-pressed', String(mode === 'best'));
  get('bleed-legend').hidden = !bleedToggle.checked;

  if (!value.ok) {
    for (const item of [ui.pieces, ui.sheets, ui.waste]) item.textContent = '—';
    for (const item of [ui.orientation, ui.spare, ui.runWaste, ui.paper, ui.tag, ui.caption]) item.textContent = '';
    ui.noFit.hidden = true;
    ui.sheet.replaceChildren(element('p', 'artboard-empty', 'Correct the job settings to preview the sheet.'));
    for (const { button, badge, result, detail } of comparison.values()) {
      button.disabled = true;
      badge.hidden = true;
      result.textContent = '—';
      detail.textContent = '';
    }
    return;
  }

  const { job } = value;
  const plan = planLayouts(job);
  const active = mode === 'best' ? plan.best : mode;
  const layout = plan.layouts[active];
  ui.pieces.textContent = number.format(layout.pieces);
  ui.orientation.textContent = labels[active] + ' layout';
  ui.sheets.textContent = layout.sheets === null ? '—' : number.format(layout.sheets);
  ui.spare.textContent = layout.sheets === null ? 'No feasible run' : number.format(layout.extraPieces) +
    (layout.extraPieces === 1 ? ' spare piece' : ' spare pieces');
  ui.waste.textContent = layout.fullSheetWaste === null ? '—' : percent.format(layout.fullSheetWaste);
  ui.runWaste.textContent = layout.runWaste === null ? 'Varies by stock and trim' : percent.format(layout.runWaste) + ' across the run';
  ui.paper.textContent = stockLabel(job) + ' · ' + decimal.format(job.stockWidth) + ' × ' + decimal.format(job.stockHeight) + ' mm';
  ui.tag.textContent = labels[active];
  ui.caption.textContent = layout.bands.length ? layout.bands.map(({ columns, rows }) =>
    columns + ' col × ' + rows + ' rows').join(' + ') : '';
  ui.noFit.hidden = layout.pieces > 0;
  ui.noFit.textContent = active === 'mixed'
    ? 'This stock cannot hold both orientations as separate rows. Try a uniform layout.'
    : 'No pieces fit in this orientation. Try another layout or adjust stock, trim, or allowances.';
  ui.sheet.replaceChildren(sheetDiagram(job, layout, bleedToggle.checked));
  for (const [method, parts] of comparison) {
    const option = plan.layouts[method];
    parts.button.disabled = false;
    parts.button.setAttribute('aria-pressed', String(active === method));
    parts.badge.hidden = !(option.pieces && plan.best === method);
    parts.result.textContent = number.format(option.pieces) + (option.pieces === 1 ? ' piece / sheet' : ' pieces / sheet');
    parts.detail.textContent = compareText(option);
  }
}

function confirmSwitch() {
  return !busy && (!dirty || window.confirm('Discard unsaved changes to the current layout?'));
}

async function refreshDrafts(showList = false) {
  try {
    const drafts = await store.list();
    get('draft-count').textContent = number.format(drafts.length);
    if (!showList) return;
    if (!drafts.length) {
      draftList.replaceChildren(element('p', 'draft-empty', 'No drafts yet. Save a layout from the planner.'));
      return;
    }
    const list = element('ul', 'draft-items');
    for (const draft of drafts) {
      const row = element('li', 'draft-item');
      const info = element('div', 'draft-info');
      const name = element('strong', '', draft.job.name);
      const note = element('span', '', stockLabel(draft.job) + ' · ' + number.format(draft.job.quantity) + ' pieces');
      const open = element('button', 'button quiet', 'Open');
      open.type = 'button';
      open.setAttribute('aria-label', 'Open ' + draft.job.name);
      open.addEventListener('click', () => {
        if (!confirmSwitch()) return;
        loadJob(draft.job, draft.choice, draft);
        dialog.close();
        nameField.focus();
      });
      const remove = element('button', 'icon-button remove-draft');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Delete ' + draft.job.name);
      remove.append(mark('trash'));
      remove.addEventListener('click', () => {
        if (window.confirm('Delete the saved draft for “' + draft.job.name + '”?')) {
          void store.remove(draft.id).then(() => {
            if (captured?.id === draft.id) { captured = null; setStatus(); }
            return refreshDrafts(true);
          }).catch(() => notify('The draft could not be deleted.', true));
        }
      });
      info.append(name, note);
      row.append(info, open, remove);
      list.append(row);
    }
    draftList.replaceChildren(list);
  } catch {
    get('draft-count').textContent = '—';
    if (showList) draftList.replaceChildren(element('p', 'draft-empty', 'This browser could not open the draft database.'));
  }
}

async function saveDraft() {
  const value = read();
  if (busy || !value.ok) return;
  const savedRevision = revision;
  const draft = { id: captured?.id ?? crypto.randomUUID(), job: value.job, choice: mode, updatedAt: Date.now() };
  busy = true;
  saveButton.disabled = true;
  try {
    await store.save(draft);
    captured = draft;
    dirty = revision !== savedRevision;
    setStatus();
    notify('Draft saved on this device.');
    await refreshDrafts(dialog.open);
  } catch {
    notify('Could not save the draft. Check this browser’s storage settings.', true);
  } finally {
    busy = false;
    render();
  }
}

function exportCsv() {
  const value = read();
  if (!value.ok) return;
  const plan = planLayouts(value.job);
  const csv = createCsv(value.job, plan, mode === 'best' ? plan.best : mode);
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = element('a', '');
  anchor.href = url;
  anchor.download = csvFilename(value.job.name);
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  notify('Layout comparison exported.');
}

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', (event) => {
  if (event.target === stock) return;
  if (event.target === fields.stockWidth || event.target === fields.stockHeight) {
    stock.value = stockSizes.find(({ width, height }) =>
      width === fields.stockWidth.valueAsNumber && height === fields.stockHeight.valueAsNumber)?.id ?? 'custom';
  }
  edit();
});
stock.addEventListener('change', () => {
  const selected = stockSizes.find(({ id }) => id === stock.value);
  if (selected) {
    fields.stockWidth.value = String(selected.width);
    fields.stockHeight.value = String(selected.height);
    edit();
  } else fields.stockWidth.focus();
});
choices.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-method]');
  if (target) { mode = target.dataset.method as Method; edit(); }
});
autoButton.addEventListener('click', () => { if (mode !== 'best') { mode = 'best'; edit(); } });
bleedToggle.addEventListener('change', render);
saveButton.addEventListener('click', () => { void saveDraft(); });
exportButton.addEventListener('click', exportCsv);
get('new-job').addEventListener('click', () => {
  if (confirmSwitch()) {
    loadJob(initialJob, 'best', null);
    nameField.focus();
  }
});
get('drafts-open').addEventListener('click', () => {
  draftList.replaceChildren(element('p', 'draft-empty', 'Loading drafts…'));
  dialog.showModal();
  void refreshDrafts(true);
});

loadJob(initialJob, 'best', null);
void refreshDrafts();
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(new URL('./offline.js', document.baseURI)).catch(() => {});
}
