import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '../data/profile';
import { withBase } from '../lib/url';

export async function GET(context: APIContext) {
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  return rss({
    title: `${site.name} — projects`,
    description: site.description,
    site: new URL(withBase('/'), context.site).href,
    items: projects.map((p) => ({
      title: p.data.codename ? `${p.data.codename} — ${p.data.title}` : p.data.title,
      description: p.data.summary,
      link: withBase(`/work/${p.id}/`),
      categories: [p.data.category, ...p.data.tags],
    })),
  });
}
