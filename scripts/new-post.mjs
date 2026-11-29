import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
const flag = (n, d = '') => { const i = args.indexOf('--' + n); return i !== -1 && args[i + 1] ? args[i + 1] : d; };
const slug = flag('slug', 'essay-' + new Date().toISOString().slice(0, 10));
const pillar = flag('pillar', 'second-order');
const langs = args.includes('--bilingual') ? ['zh', 'en'] : [flag('lang', 'zh')];
const today = new Date().toISOString().slice(0, 10);
for (const lang of langs) {
  const dir = path.resolve(process.cwd(), 'src/content/writing', lang);
  fs.mkdirSync(dir, { recursive: true });
  const fp = path.join(dir, slug + '.mdx');
  if (!fs.existsSync(fp)) {
    fs.writeFileSync(fp, `---\ntitle: "Draft Title"\ndescription: "Thesis summary."\nlang: "${lang}"\nslugKey: "${slug}"\ntranslationKey: "${slug}"\npillar: "${pillar}"\nstatus: "seedling"\npublishedAt: ${today}\n---\n\nWrite here...\n`);
    console.log('[created]', fp);
  }
}
