import { getCollection } from 'astro:content';
import { SITE } from '../config/site';
import { withBase } from '../i18n/ui';
import type { APIRoute } from 'astro';
export const GET: APIRoute = async ({ site }) => {
  const origin = (site || new URL('https://pzhang15.github.io')).origin;
  const posts = (await getCollection('writing')).sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf());
  const lines = [`# ${SITE.author.en} — Second-Order Notes`, '', `> ${SITE.roleLine.en}`, '', ...posts.map((p) => `- [${p.data.lang.toUpperCase()}] [${p.data.title}](${origin}${withBase(`/${p.data.lang}/writing/${p.data.slugKey}`)}): ${p.data.description}`)];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
