/**
 * Prefix an internal path with the configured base path, so links work both on
 * GitHub Pages (https://<user>.github.io/<repo>/) and on a custom domain (/).
 */
export function withBase(path = '/'): string {
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}` || '/';
}

/** Strip the base path from a pathname so it can be compared with nav hrefs. */
export function stripBase(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const rest = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  const normalised = rest.replace(/\/$/, '');
  return normalised === '' ? '/' : normalised;
}
