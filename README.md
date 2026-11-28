# Keyur Hirpara — Portfolio

Personal portfolio of Keyur Hirpara, Senior Generative AI Engineer (agentic AI & LLM systems).

Live: https://hkingstar1516.github.io/HKingStar/ (once GitHub Pages is enabled — see below)

Built with Astro 5, plain token-based CSS and a few lines of vanilla TypeScript. No UI framework is shipped to the browser.

## Run locally

```bash
npm ci
npm run dev        # http://localhost:4321/HKingStar/
npm run build      # static site in dist/
npm run preview    # serve dist/
```

## Quality gates

```bash
npm run check      # astro check (types + templates)
npm test           # Playwright: every page in dark + light, desktop + mobile, axe WCAG 2.2 AA, links, filter, palette, theme
npm run denylist   # fails if a term from CONTENT_DENYLIST appears in src/, dist/ or public/
```

`CONTENT_DENYLIST` is a comma-separated list kept as a GitHub Actions secret so the list itself is never committed. Locally, pass it as an environment variable.

## Editing content

| What | Where |
|---|---|
| Name, links, proof numbers, skills, experience, awards | `src/data/profile.ts` |
| Case studies (one file each, typed frontmatter) | `src/content/projects/*.md` |
| Research entries | `src/content/research/*.md` |
| Design tokens and rules | `src/styles/global.css`, `design-system/MASTER.md` |
| Plan and roadmap | `docs/PORTFOLIO_PLAN.md` |

After changing project titles or the resume page, regenerate the assets:

```bash
npm run og                                             # public/og/*.png social cards
npm run build && npm run resume:pdf && npm run build   # public/resume.pdf
```

## Deploy

`.github/workflows/deploy.yml` builds, type-checks, runs the denylist check and deploys `dist/` to GitHub Pages on every push to `main`. `.github/workflows/ci.yml` runs the full test suite on pull requests and other branches.

One-time setup in the repository settings:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. **Settings → Secrets and variables → Actions → New repository secret:** `CONTENT_DENYLIST`.

### Custom domain (later)

1. Add the domain under Settings → Pages.
2. Add repository variables `SITE_URL=https://your-domain` and `BASE_PATH=/`.
3. Push to `main`.
