# UNREAL CAFE — build contracts & workspace map

Read this before touching files. The Lead owns integration; teammates own only the
files listed under their name.

## Product brief

A club homepage for **UNREAL CAFE / 虚幻咖啡馆**:

1. Short cinematic loader: a **coffee-liquid vortex** (crema swirling in an espresso cup).
2. The home page is a **3D café**, camera framing matching `咖啡馆1.blend` /
   the supplied reference screenshot.
3. On the bar counter sit **four coffee cups**. Hovering a cup highlights it; clicking
   flies the camera to a **side/top close-up** and reveals a floating menu on a
   **vertical plane**, with four labels laid out **horizontally**:
   想法提案 / 分拣池 / 许愿祭坛 / 收藏馆.
4. Clicking a label routes to `/ideas`, `/sorting`, `/wish`, `/collection` — four
   **distinctly art-directed “under construction / 404” pages**.
5. Node/Express serves the SPA + API. Vite builds assets. three.js renders the café.

Visual language: warm espresso browns, cream ceramic, brass, deep café green,
soft morning light, fine grain, quiet Swiss-editorial typography with Chinese
serif accents. Nothing neon/techy. Think “A24 café title sequence”.

## File ownership

| Path | Owner | Notes |
| --- | --- | --- |
| `index.html`, `src/main.js`, `src/router.js`, `src/styles/base.css` | Lead | do not edit |
| `server/**`, `scripts/**`, `public/**`, `docs/**`, `README.md` | Lead | do not edit |
| `src/scene/**`, `src/ui/**`, `src/data/**` | Lead | do not edit |
| `src/fx/coffee-loader.js`, `src/fx/coffee-loader.css` | **loader-fx** | fully replace placeholder |
| `src/pages/pages.js`, `src/pages/pages.css` (+ optional `src/pages/illustrations.js`) | **pages-smith** | fully replace placeholder |
| `loader-demo.html`, `pages-demo.html` | respective owner | temporary; delete before final |

Every file you create outside your scope must be listed in your final report and
removed. Do not edit `package.json`, `vite.config.mjs`, `index.html`, or another
teammate’s files.

## API data shape

`GET /api/sections` → `{ site, sections }`; fallback mirror is `src/data/sections.js`.

```js
{
  id: 'ideas', slug: 'ideas', no: '01',
  title: '想法提案', latin: 'IDEAS', kicker: 'IDEA COUNTER',
  tagline: '把没说出口的灵感，先放进杯子里。',
  description: '一个收集社员奇思妙想的提案柜台。还没开工，但杯子已经热好了。',
  accent: '#d9a961', pageTheme: 'note'
}
```

Routes: `/` (café), `/ideas`, `/sorting`, `/wish`, `/collection`.
Unknown slugs fall back to the café home (do not invent new routes).

## Contract A — loader (`src/fx/coffee-loader.js`)

```js
export function createCoffeeLoader({ mount, brand, reducedMotion } = {}) {
  // ...
  return {
    setProgress(value /* 0..1 */, label /* optional string */) {},
    playIntro() {},                // scene ready: optional “one last swirl”
    finish() /* Promise<void> */,  // fade out; resolve once overlay is removed
    destroy() {}                   // immediate cleanup (no animation)
  };
}
```

Hard requirements:

- Mounts its own markup into `#loader-root`; full-viewport overlay, `position:absolute; inset:0`.
- Coffee vortex is the centrepiece: swirling crema in coffee, top-down espresso-cup
  framing, subtle steam/particles. Use `<canvas>` (WebGL preferred, Canvas2D allowed if
  genuinely beautiful), CSS, or inline SVG — no external libs, no network requests.
- Branding: `UNREAL CAFE` + `虚幻咖啡馆`; progress as a percentage or 00–100 dial with
  a short EN/CN status line (“研磨中 / GRINDING”, “注水中 / POURING”, …).
- Minimum ≥1.6 s of vortex before it may finish; it must tolerate `setProgress` calls
  arriving out of order and never block forever if loaded instantly.
- `finish()` resolves only after the overlay is invisible/removed (~0.6–0.9 s fade).
- `prefers-reduced-motion`: gentler/static version, still elegant. Also respect the
  `reducedMotion` option.
- Proper cleanup of RAF loops/listeners on `finish`/`destroy`.
- Must look excellent at 1440×900 and 390×844; safe-area aware.
- `role="status"`/`aria-live` for progress text; loader is not keyboard-trapping.
- All CSS class names prefixed `cl-` or `coffee-loader` to avoid collisions.

## Contract B — sub pages (`src/pages/pages.js`)

```js
export const PAGE_SLUGS = ['ideas', 'sorting', 'wish', 'collection'];

export function mountSectionPage(slug, root, context) {
  // root = #page-root (position:absolute; inset:0; pointer-events:none until routed)
  // context = { section, sections, backToCafe, navigate, reducedMotion }
  return { destroy() {} };
}
```

Each page must:

- Fill the viewport (its own scroller allowed) and be a complete, self-contained
  art piece — **four styles that clearly do not look like the same template**:
  - `ideas` — warm paper / letterpress / sticky-note “proposal counter”, cream + ink.
  - `sorting` — cool pooled teal, pools/bubbles/conveyor sorting, technical labels.
  - `wish` — dark candlelit altar, embers/copper, ritual serif typography.
  - `collection` — restrained museum vitrine, bone/ivory, huge negative space,
    thin frames, exhibit labels.
- Clearly read as an unfinished room / 404: e.g. big `404`, “ROOM NOT READY”,
  “未完工”, a poetic construction note, a fake ETA/progress/dust sheet, and the room
  title from `context.section`. Do not pretend the feature exists.
- Include a visible **返回咖啡馆 / BACK TO CAFÉ** control (calls `backToCafe`) plus
  2–3 quiet links to the other rooms (calls `navigate(slug)`). Buttons/links keyboard
  accessible.
- Use `context.section` data, but work with fallbacks if fields are missing.
- Responsive (test 390×844), `prefers-reduced-motion` safe.
- Entrance transition when mounted (page slides/fades in ~500–700 ms) and an
  optional `data-leaving` visual state; `destroy()` removes DOM + listeners promptly.
- No external fonts/images/network. Inline SVG/CSS/canvas only. Fonts: reuse
  `var(--uc-font-display)`, `var(--uc-font-serif)`, `var(--uc-font-sans)`,
  `var(--uc-font-mono)` and the color tokens from `src/styles/base.css`; scoped
  classes prefixed `pg-`. You may load `pages.css` from `pages.js`.
- Must not modify the 3D scene or global state.

## Verification workflow

Project already has `vite`, `three`, `express`, `playwright-core` installed and Chrome
available at `C:\Program Files\Google\Chrome\Application\chrome.exe`.

For isolated work create your own temporary demo page (e.g. `loader-demo.html`) and run:

```powershell
npx vite --port 5201 --strictPort
```

Open `http://127.0.0.1:5201/loader-demo.html`. For screenshots use
`playwright-core` with `channel: 'chrome'` (headless) or your own temp script; store
screenshots under `.artifacts/` (git-ignored). Delete demo files before finishing.
The Lead runs the real server on `http://127.0.0.1:5173`.

Report back: files changed, verified viewports, any integration caveats.
