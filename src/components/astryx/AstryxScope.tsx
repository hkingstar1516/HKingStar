// Astryx for the portfolio. Two wrappers, one theme (src/themes/portfolio,
// made with the Astryx theme editor: Neutral + the site's ember accent + Geist).
//
// - AstryxScope: for components Astro renders to static HTML (no JavaScript).
//   mode="system" writes no colour mode of its own, so the tokens' light-dark()
//   values follow <html data-theme>, which the site's theme toggle already sets.
// - AstryxRoot: for hydrated islands. A root <Theme> writes data-theme on
//   <html>, so it is given the site's current mode and follows the toggle,
//   instead of overriding it.
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { themes, defaultThemeSlug } from '../../astryx-themes';

type Mode = 'light' | 'dark';
const theme = themes[defaultThemeSlug];

// The site's mode, tracked from first load so a root Theme mounting later
// (which clears data-theme for a moment) never reads a stale or empty value.
let siteMode: Mode = 'dark';
const readMode = (): Mode | null => {
  const t = document.documentElement.dataset.theme;
  return t === 'light' || t === 'dark' ? t : null;
};
const listeners = new Set<(m: Mode) => void>();
if (typeof document !== 'undefined') {
  siteMode = readMode() ?? 'dark';
  new MutationObserver(() => {
    const m = readMode();
    if (m && m !== siteMode) {
      siteMode = m;
      listeners.forEach((fn) => fn(m));
    }
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}

export function AstryxScope({ children }: { children: ReactNode }) {
  return (
    <Theme theme={theme} mode="system">
      {children}
    </Theme>
  );
}

export function AstryxRoot({ children }: { children: ReactNode }) {
  // Server HTML and the first client render use "system" (follows <html>), so
  // hydration matches; the layout effect then pins the site's mode before paint.
  const [mode, setMode] = useState<Mode | 'system'>('system');
  useLayoutEffect(() => {
    setMode(siteMode);
    listeners.add(setMode);
    return () => {
      listeners.delete(setMode);
    };
  }, []);
  return (
    <Theme theme={theme} mode={mode}>
      {children}
    </Theme>
  );
}
