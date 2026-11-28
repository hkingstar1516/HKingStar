# Design system — Portfolio v2

Source of truth: Figma file **Keyur Hirpara — Portfolio v2**
(https://www.figma.com/design/snxUMWTbFAR3o80Yqrx3YP). Code mirrors it 1:1.

## Principles
- Neutral near-black canvas, one ember accent used only for live paths, data highlights and focus.
- No gradients, glass, glows or decorative motion. Motion explains a mechanism (data flow, steps, bars).
- Visual first: every project is shown as its real architecture; numbers are measured and sourced.

## Tokens (`src/styles/global.css` ↔ Figma variables)
| Token | Dark | Light |
| --- | --- | --- |
| `--bg` (bg/canvas) | #09090B | #FAFAF9 |
| `--surface` (bg/surface) | #111114 | #FFFFFF |
| `--raised` (bg/raised) | #18181C | #F4F4F2 |
| `--border` / `--border-strong` | #222228 / #34343C | #E7E5E4 / #D6D3D1 |
| `--text` / `--text-2` / `--text-3` | #F4F4F5 / #A1A1AA / #8B8B94 | #0C0A09 / #57534E / #6F6A65 |
| `--accent` / `--accent-subtle` | #F0652F / #2A1710 | #C2410C / #FDEDE5 |
| `--ok` | #4ADE80 | #15803D |

`--text-3` was lifted from Figma's #71717A / #78716C to meet WCAG AA (4.5:1) on the canvas.

Type: Geist (UI) + Geist Mono (labels, data). Display 80/84, H2 40/46, H3 24/32, Body 16/26, Label mono 11–12 uppercase.
Spacing: 4-pt scale. Radius: 6 / 10 / 14.

## Components (Figma → code)
Button → `.btn`, `.btn-primary`, `.btn-ghost` · Tag → `.chip` · Status → `StatusBadge.astro` ·
Metric → `Metric.astro` · Section header → `.section-head` · Nav bar → `Header.astro` ·
Project card → `ProjectCard.astro` · Diagram/* → `ProjectArt.astro`.

## Diagrams
`src/lib/art.mjs` holds one spec per project and renders it twice: `mode: 'web'` (CSS variables + SMIL
motion, the site) and `mode: 'figma'` (flat hex, imported as the Figma `Diagram/*` components).
`swimlane()` draws the request lifecycle and `dataMap()` the data architecture from `src/data/design.ts`.
`node scripts/export-art.mjs <dir>` writes the Figma SVGs and a review sheet.
