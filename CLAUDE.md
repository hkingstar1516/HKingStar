@AGENTS.md

# Portfolio: UI rules for agents

## Always prefer Astryx for UI

Build any new or changed UI with Astryx components (https://github.com/meta/astryx). The `astryx@astryx` Claude Code plugin is enabled in `.claude/settings.json`. Hand-written markup and CSS are only for parts Astryx has no component for: the SVG system diagrams in `src/lib/art.mjs` and the interactive labs.

- Look a component up before you use it: `npm run astryx -- search "<what you need>"`, then `npm run astryx -- component <Name>`.
- Components live in `src/components/astryx/` as React (`.tsx`). The files are:
  - `parts.tsx`: shared pieces (`SectionHead`, `Eyebrow`, `MetricGrid`, and `ICONS`, which uses Lucide).
  - `HomeSections.tsx`: hero, proof, results, experience, skills, research, contact and the dialog bar.
  - `SiteParts.tsx`: TopNav header, footer, résumé and 404.
  - `CaseStudyParts.tsx`: case-study sections and `InfoGrid`.
  - `ExplorerParts.tsx`: explorer and case-study block heads (`XHead`), `XPageHead`, and `XButton`, the lab control that passes `data-*` to the `<button>`.
  - `ProjectLibrary.tsx`: the only hydrated island.
- Native controls stay native where the Astryx version would need React running in the browser: lab `<select>`, `<input type="range">`, the graph filter chips and the system-design tabs. Their scripts drive them directly.
- Cascade order is declared in `Base.astro`: `@layer reset, site-base, astryx-base, astryx-theme`. The site's element defaults (`global.css`, `@layer site-base`) beat Astryx's reset, and Astryx components beat both. Never put element-level rules (`a`, `button`, `h1`…) outside that layer, or they override Astryx components.
- How the components are used:
  - **Static parts**, such as the case-study sections in `CaseStudyParts.tsx`, are used from `.astro` files **without** a `client:` directive. They render to HTML and ship no JavaScript. Wrap them in `AstryxScope`.
  - **Interactive parts**, such as `ProjectLibrary.tsx`, are islands (`client:visible` or `client:idle`). Wrap them in `AstryxRoot`, which keeps Astryx's colour mode in step with the site's theme toggle (`<html data-theme>`). Its outer `VStack` is required, because the Theme wrapper is `display: contents` and `client:visible` cannot see it otherwise.
- Style with component props, then tokens (`var(--color-*)`, `var(--spacing-*)`, `var(--radius-*)`). Do not use raw hex, px, `className` or `<div>` in Astryx components.
- The theme is `portfolio` (Neutral, the site's ember accent `#c2410c` / `#f0652f`, and Geist). Change it only with the theme editor, never by hand:
  `npm run astryx -- experimental theme editor set portfolio <thing> <value>`, or `... editor how "<what you want>"`.
  The editor writes `themes/portfolio/` and the app copy in `src/themes/portfolio/`. Look at the result with `... editor show portfolio --png`.
- Before you deliver, run `npm run astryx -- doctor --built dist` and `npm run astryx -- doctor --built src/components/astryx`. Both must pass with no warnings.

## Content rules

- All content is real: numbers come from the project's own measurements. Never invent metrics, clients or results.
- Sources, newest first: each product's fact sheet and catalogue records in the Sales Engine repo (`docs/products/*-facts.md`, `backend/seed/catalogue/*.json`, blueprint §07), then the project's own repo. Use only facts the sheets mark **public**; leave NDA and internal facts out of the site.
- ARGUS: the 91.0% is of 3,551 *known* attacks (1 Jul 2026, earlier test estate). Never write "zero false positives" for the platform; the lifetime figure is 5 false positives in 29,251 confirmed detections.
- MOTUS, VITA and PRAXIS have only their catalogue one-liners as product documents; their architecture detail comes from the owner's design documents.
- Projects are presented as the owner's own work. `npm run denylist` (with `CONTENT_DENYLIST` set) must pass.
- Write copy in plain, human language.

## Checks

`npm run check`, `npm run build`, and `npx playwright test --trace off` (desktop and mobile, with axe WCAG 2.2 AA) must all pass before you push.
