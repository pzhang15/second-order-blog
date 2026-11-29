import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const skipBuild = process.argv.includes('--skip-build');
const rawBase = (process.env.ASTRO_BASE ?? '/second-order-blog').replace(/\/$/, '');
const siteUrl = process.env.ASTRO_SITE || process.env.CF_PAGES_URL || 'https://pzhang15.github.io';

if (!skipBuild) {
  console.log(`1/4 Running Astro production build (site=${siteUrl}, base=${rawBase || '/'})...`);
  execFileSync('npm', ['run', 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      ASTRO_SITE: siteUrl,
      ASTRO_BASE: rawBase,
    },
  });
} else {
  console.log(`1/4 Reusing existing dist/ build (base=${rawBase || '/'})...`);
}

const distDir = path.join(root, 'dist');
const requiredFiles = [
  'index.html',
  '404.html',
  'robots.txt',
  '_headers',
  '_redirects',
  'zh/index.html',
  'en/index.html',
  'zh/writing/index.html',
  'en/writing/index.html',
  'zh/notes/index.html',
  'en/notes/index.html',
  'zh/projects/index.html',
  'en/projects/index.html',
  'zh/about/index.html',
  'en/about/index.html',
  'zh/rss.xml',
  'en/rss.xml',
  'llms.txt',
  'studio/index.html',
  'studio.webmanifest',
  'sitemap-index.xml',
  'sitemap-0.xml',
  'favicon.svg',
  'images/hero-motif.svg',
  'images/second-order-motif.svg',
  'images/ai-architecture-motif.svg',
  'images/product-craft-motif.svg',
];

console.log('2/4 Checking required static routes, edge configs, and assets...');
for (const rel of requiredFiles) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
    throw new Error(`Missing or empty build artifact: dist/${rel}`);
  }
}

console.log('3/4 Auditing sitemap exclusion, robots.txt, and HTML links...');
const sitemap = fs.readFileSync(path.join(distDir, 'sitemap-0.xml'), 'utf8');
if (sitemap.includes('/studio')) {
  throw new Error('Private /studio route leaked into sitemap-0.xml');
}
const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
if (!robots.includes('Disallow:') || !robots.includes('Sitemap:')) {
  throw new Error('robots.txt missing Disallow or Sitemap directives');
}

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

if (rawBase) {
  const strayLinks = [];
  for (const htmlFile of walkHtml(distDir)) {
    const html = fs.readFileSync(htmlFile, 'utf8');
    const re = /(?:href|src)="(\/[^"]*)"/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      const val = m[1];
      if (!val.startsWith(rawBase)) {
        strayLinks.push(`${path.relative(distDir, htmlFile)} -> ${val}`);
      }
    }
  }
  if (strayLinks.length > 0) {
    throw new Error(`Found root-relative links missing ${rawBase} prefix:\n${strayLinks.join('\n')}`);
  }
}

console.log('4/4 Checking profile.json schema...');
const profile = JSON.parse(fs.readFileSync(path.join(root, 'src/data/profile.json'), 'utf8'));
if (!profile.nowUpdated || !Array.isArray(profile.nowItems?.zh) || !Array.isArray(profile.projects?.en)) {
  throw new Error('src/data/profile.json schema is invalid');
}

console.log('✓ All site integrity checks passed (404, _headers, _redirects, robots.txt, sitemap, and links verified).');
