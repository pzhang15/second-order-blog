import type { APIRoute } from 'astro';
import { withBase } from '../i18n/ui';

export const GET: APIRoute = ({ site }) => {
  const origin = (site || new URL('https://pzhang15.github.io')).origin;
  const sitemapUrl = `${origin}${withBase('/sitemap-index.xml')}`;
  const studioDisallow = withBase('/studio');

  const body = [
    'User-agent: *',
    'Allow: /',
    `Disallow: ${studioDisallow}`,
    `Disallow: ${studioDisallow}/`,
    '',
    `Sitemap: ${sitemapUrl}`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
