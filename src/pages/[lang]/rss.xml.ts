import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { SITE, type Lang } from '../../config/site';
import { UI, withBase } from '../../i18n/ui';
import type { APIContext } from 'astro';
export function getStaticPaths() { return [{ params: { lang: 'zh' } }, { params: { lang: 'en' } }]; }
export async function GET(context: APIContext) {
  const lang = (context.params.lang || 'zh') as Lang;
  const posts = (await getCollection('writing')).filter((e) => e.data.lang === lang).sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf());
  return rss({ title: SITE.brandTitle[lang], description: UI[lang].hero.lead, site: context.site || 'https://pzhang15.github.io', items: posts.map((p) => ({ title: p.data.title, pubDate: p.data.publishedAt, description: p.data.description, link: withBase(`/${lang}/writing/${p.data.slugKey}/`) })) });
}
