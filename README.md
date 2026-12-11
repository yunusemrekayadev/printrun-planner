# PrintRun Planner

PrintRun Planner is a TypeScript web app for small print shops. Enter stock and finished-piece dimensions, compare how many pieces fit in three layouts, and estimate how many sheets the job needs. Preview the result, save a draft on the device, or export the comparison as CSV.

[Live demo](https://yunusemrekayadev.github.io/printrun-planner/) · [GitHub Actions](https://github.com/yunusemrekayadev/printrun-planner/actions/workflows/ci.yml)

## Screenshots

![Desktop planner with job setup, a scaled sheet, and layout results](docs/screenshots/planner-desktop.png)

| Mobile preview | Saved drafts |
| --- | --- |
| <img src="docs/screenshots/preview-mobile.png" width="300" alt="Print sheet preview and orientation options on mobile"> | ![Saved drafts dialog with the available Open and Delete actions](docs/screenshots/saved-drafts.png) |

Dark theme:

![Desktop planner in the dark theme](docs/screenshots/planner-dark.png)

<img src="docs/screenshots/planner-mobile-dark.png" width="300" alt="Job setup in the dark theme on mobile">

## Features

- Start with SRA3, A3, A4, Tabloid, US Letter, or custom stock.
- Choose finished trim dimensions, bleed, gutters, edge margin, and run quantity.
- Compare upright, rotated, and mixed-row layouts. Best fit selects the highest yield and prefers the simpler uniform layout when yields tie.
- View the sheet with dimensional rulers, trim and bleed boundaries, and an optional bleed overlay.
- See sheets required, spare capacity, full-sheet trim waste, and total run waste.
- Save, reopen, update, and delete named drafts in IndexedDB. After the first successful online load, the production app and drafts can be reopened offline on the same device.
- Export the inputs and all layout results to CSV. Text fields are escaped for spreadsheet import.
- Switch between light and dark themes with the header toggle. Without a saved choice, the app follows the system color scheme.

## Design and theming

The interface uses a sticky translucent header with a pill-shaped tab switcher, rounded cards with soft shadows, a dotted artboard behind the sheet preview, and a pill-shaped toast for feedback. Headings use Manrope and body text uses DM Sans.

Every color, including the sheet preview's SVG fills, is a CSS custom property at the top of `src/styles.css`. The light palette is the default and `:root[data-theme="dark"]` overrides it.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--primary` | `#1D4A38` | `#9FE0B4` | Save button, selected states |
| `--focus` | `#268052` | `#6FCF97` | Focus rings, selected layout card |
| `--lime` | `#DAF3A0` | `#D6F29A` | Logo and "Best yield" badge |
| `--bg` / `--surface` | `#F2F5F0` / `#FFFFFF` | `#0B120F` / `#131C18` | Page and cards |
| `--danger` on `--danger-bg` | `#8A3023` on `#FFF2EA` | `#FFB4A2` on `#3A1D17` | Validation errors |

An inline script in `index.html` sets `data-theme` before the first paint from the saved choice (`printrun-planner.theme` in localStorage) or `prefers-color-scheme`. The paper sheet stays light in both themes so the preview still looks like printed stock. `src/domain/theme.ts` holds the pure theme rules and has unit tests. Transitions are turned off when the system asks for reduced motion.

## Layout and waste model

The engine calculates in hundredths of a millimeter. Each piece occupies its trim width and height plus bleed on both sides. The gutter is measured between bleed edges. The edge margin is the minimum clearance around the usable stock. For mixed layouts, the engine evaluates each feasible split into upright and rotated rows. Both orientations have to appear in a mixed layout.

| Metric | Calculation |
| --- | --- |
| Pieces per sheet | Sum of columns × rows across the available orientation bands |
| Sheets required | Run quantity divided by pieces per sheet, rounded up |
| Spare pieces | Capacity across all sheets minus the run quantity |
| Full-sheet trim waste | Sheet area outside the finished pieces on a full sheet |
| Run trim waste | Stock area across the entire run outside the requested finished pieces |

The model compares rectangular grids and mixed rows. Estimates depend on the entered dimensions and allowances. The preview uses illustrative artwork and serves as a planning aid. Press-specific gripper space, paper grain, spoilage, and production-ready imposition files are outside this model.

## Technology and architecture

| Technology | Purpose |
| --- | --- |
| TypeScript, HTML, CSS | Typed domain and storage contracts with semantic, responsive browser controls |
| Native SVG | Scale the layout to different viewports. Repeated patterns render large runs without one DOM element per piece. |
| IndexedDB | Keep multiple drafts with atomic writes and a versioned schema. [IndexedDB reference](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB) |
| Vite and a service worker | Bundle the app and cache a versioned set of HTML, CSS, scripts, and fonts for offline use. [Vite TypeScript guide](https://vite.dev/guide/features.html#typescript) |
| Node test runner, Playwright, axe-core | Cover the layout engine, draft adapter, and built browser application |

~~~mermaid
flowchart LR
  FORM["Job setup and orientation controls"] --> ENGINE["Typed validation and layout engine"]
  ENGINE --> PREVIEW["Scaled SVG and run metrics"]
  ENGINE --> CSV["CSV export"]
  FORM <--> DRAFTS["IndexedDB draft store"]
  BUILD["Vite production build"] --> CACHE["Service-worker asset cache"]
  CACHE --> FORM
~~~

### Draft schema

The browser database is `printrun-planner.v1`. The `drafts` object store uses `id` as its key. Drafts store job settings and the selected layout mode. The planner recalculates metrics when a draft opens.

~~~mermaid
erDiagram
  DRAFT ||--|| JOB_SETTINGS : stores
  DRAFT {
    string id PK
    string choice
    number updatedAt
  }
  JOB_SETTINGS {
    string name
    number stockWidth
    number stockHeight
    number trimWidth
    number trimHeight
    number bleed
    number gutter
    number margin
    number quantity
  }
~~~

### Project layout

~~~text
printrun-planner/
├── .github/workflows/ci.yml
├── docs/screenshots/
├── public/icon.svg
├── src/
│   ├── data/drafts.ts
│   ├── domain/csv.ts
│   ├── domain/layout.ts
│   ├── domain/theme.ts
│   ├── presentation/sheet.ts
│   ├── presentation/ui.ts
│   ├── main.ts
│   └── styles.css
├── tests/
│   ├── browser/planner.spec.ts
│   ├── csv.test.ts
│   ├── drafts.test.ts
│   ├── layout.test.ts
│   └── theme.test.ts
├── tools/screenshots.mjs
├── index.html
├── playwright.config.ts
└── vite.config.ts
~~~

## Run locally

Use Node.js 24 or newer and npm.

~~~sh
npm ci
npm run dev
~~~

Use the production preview to verify the offline asset cache.

~~~sh
npm run build
npm run preview
~~~

## Tests and GitHub environments

~~~sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
~~~

The unit suite enforces at least 85% line coverage on the domain and draft adapter. Browser checks verify orientation changes, invalid dimensions, offline reload and draft recovery, CSV downloads, responsive widths, keyboard navigation, the theme toggle, and automated accessibility in both light and dark themes.

The `main` environment publishes to GitHub Pages after tests pass. The `dev` and `test` environments record verified previews and provide downloadable static builds. In a fork, select **GitHub Actions** as the Pages source to enable publishing. Commits follow Conventional Commits.

To recapture screenshots after building, run `npm run preview -- --host 127.0.0.1 --port 4181` and then `npm run screenshots` in a second terminal.

## Future work

- Add stock cost and a make-ready sheet allowance.
- Add grain direction and press-specific margin presets.
- Compare the costs of different stock sizes side by side.

## License

MIT. See [LICENSE](LICENSE).
