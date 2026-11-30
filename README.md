# Keyur Hirpara — Portfolio

Personal portfolio of Keyur Hirpara, Senior Generative AI Engineer (agentic AI & LLM systems).

Live: https://hkingstar1516.github.io/HKingStar/portfolio/

Built with Astro 5, plain token-based CSS and a few lines of vanilla TypeScript. No UI framework is shipped to the browser.

## Run locally

```bash
npm ci
npm run dev        # http://localhost:4321/HKingStar/portfolio/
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

After changing project titles, regenerate the social card:

```bash
npm run og   # public/og/*.png social cards
```

The résumé is Keyur's own PDF at `public/resume.pdf`; replace that file to update it.

## Deploy

`.github/workflows/deploy.yml` type-checks, builds, runs the denylist check and copies `dist/` into the `portfolio/` folder of the `gh-pages` branch on every push to `main` (or on manual dispatch). GitHub Pages already serves `gh-pages`, so the site updates about a minute later. Other files on `gh-pages` are left untouched. `.github/workflows/ci.yml` runs the full test suite on pull requests and other branches.

Optional: add a repository secret `CONTENT_DENYLIST` (Settings → Secrets and variables → Actions) so deploys fail if a listed term appears on the site.

### Cloudflare Pages (main address)

The public address is https://keyur-hirpara-portfolio.pages.dev, hosted free on Cloudflare Pages, the same way as the wedding sites. Publish from a Windows computer where Wrangler is logged in (`npx wrangler@4 login --scopes account:read user:read pages:write`, once):

```powershell
git pull
powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1
```

The script builds the site for the root of that address (`SITE_URL=https://keyur-hirpara-portfolio.pages.dev`, `BASE_PATH=/`), creates the Cloudflare project the first time, and uploads `dist/` as the live version. Rollbacks and custom domains are under Workers & Pages → `keyur-hirpara-portfolio` on dash.cloudflare.com.

### Custom domain (later)

1. Add the domain under Settings → Pages.
2. Add repository variables `SITE_URL=https://your-domain` and `BASE_PATH=/`.
3. Push to `main`.
