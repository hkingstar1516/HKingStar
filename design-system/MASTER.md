# Design System — MASTER

Source of design rules for every page. Page-specific overrides go in
`design-system/pages/<page>.md` and win over this file. Derived from the
`ui-ux-pro-max` skill (pattern: Trust & Authority + Portfolio Grid; type:
developer mono + sans), tuned for a dark-first technical identity.

## Principles

1. **Proof before ask.** Numbers, systems and diagrams come before any call to action.
2. **Every claim carries its conditions.** Metrics show hardware / dataset next to the number.
3. **Status is always visible.** Each project shows a status badge (see below).
4. **Diagrams are the visuals.** No stock art; architecture drawings carry the identity.
5. **Quiet motion.** Motion explains, never decorates. Off under `prefers-reduced-motion`.

## Tokens (`src/styles/global.css`)

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#0B1120` | `#FAFAFA` | Page background |
| `--surface` | `#0F1729` | `#F4F4F5` | Raised sections, chips |
| `--card` | `#141D31` | `#FFFFFF` | Cards |
| `--border` | `rgba(255,255,255,.09)` | `#E4E4E7` | Hairlines |
| `--text` | `#F8FAFC` | `#09090B` | Body text |
| `--muted` | `#94A3B8` | `#52525B` | Secondary text (≥ 4.5:1 on bg) |
| `--accent` | `#22D3EE` | `#0E7490` | Links, focus, primary CTA |
| `--ok` | `#4ADE80` | `#15803D` | Shipped / measured |
| `--warn` | `#FBBF24` | `#B45309` | System design / design target |

Spacing: 4 px base — 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96.
Radius: 6 (chips), 10 (cards), 999 (pills).
Container: max 1120 px, 20 px gutter (16 px under 400 px).

## Typography

- Sans: **Inter Variable** — body 17 px / 1.65, headings 650 with −0.02em tracking.
- Mono: **JetBrains Mono** — labels, badges, metrics, code; 500 weight.
- Scale: 12 · 14 · 16 · 17 · 20 · 24 · 32 · 44 · 60. Max line length 70ch.

## Components

- **StatusBadge** — mono pill. `Shipped` / `Running in CI` / `Built & measured` / `Published` (ok), `Built` / `Core built` (accent), `System design` (warn).
- **ProjectCard** — category eyebrow, title, codename, summary, stack chips, status badge; whole card is one link.
- **MetricCard** — large mono value, label, small condition line.
- **Diagram** — `flow` (numbered steps with connectors) and `layers` (stacked bands with chips), pure HTML/CSS, read by screen readers as lists.

## Interaction

- Focus ring: 2 px `--accent`, 2 px offset, never removed.
- Hover: 150–200 ms colour / border / translateY(−2px) only.
- Touch targets ≥ 44 px. One primary CTA per view.
- Theme: stored choice, else system preference. Toggle in header.

## Avoid

Template look, gradient blobs, emoji icons, carousels, auto-play media,
gray-on-gray text, hype words, roadmap numbers presented as achievements.
