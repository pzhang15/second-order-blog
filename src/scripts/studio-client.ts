// 2° Editorial Studio — Dual-Engine Client (Local Full-Stack API + GitHub Cloud REST/Git Data API)

type ContentKind = 'writing' | 'notes';
type StudioMode = 'writing' | 'notes' | 'profile';
type Lang = 'zh' | 'en';
type LangScope = 'zh' | 'en' | 'bilingual';
type Pillar = 'ai-research' | 'product' | 'second-order';
type PostStatus = 'seedling' | 'budding' | 'evergreen';
type PublishStrategy = 'direct' | 'pr';

interface ProfileNowItem {
  label: string;
  detail: string;
}

interface ProfileProjectItem {
  title: string;
  period: string;
  summary: string;
  tags: string[];
  href: string;
}

interface ProfileData {
  nowUpdated: string;
  nowItems: { zh: ProfileNowItem[]; en: ProfileNowItem[] };
  projects: { zh: ProfileProjectItem[]; en: ProfileProjectItem[] };
}

interface ContentEntry {
  id: string;
  kind: ContentKind;
  lang: Lang;
  path: string;
  slug: string;
  translationKey: string;
  title: string;
  description: string;
  pillar: Pillar;
  status: PostStatus;
  featured: boolean;
  readingMinutes: number;
  publishedAt: string;
  coverImage: string;
  tags: string[];
  body: string;
}

interface DraftLocaleFields {
  title: string;
  description: string;
  tagsText: string;
  body: string;
}

interface StudioDraft {
  kind: ContentKind;
  langScope: LangScope;
  activeLang: Lang;
  slug: string;
  translationKey: string;
  pillar: Pillar;
  status: PostStatus;
  featured: boolean;
  publishedAt: string;
  coverImage: string;
  zh: DraftLocaleFields;
  en: DraftLocaleFields;
}

interface StagedAsset {
  path: string;
  base64: string;
  previewUrl: string;
}

declare global {
  interface Window {
    __STUDIO_SEED__?: {
      basePath: string;
      repo: string;
      liveSiteUrl: string;
      items: ContentEntry[];
      images: string[];
      profile?: ProfileData;
    };
  }
}

const STORAGE_DRAFT_KEY = 'pz_studio_draft_v1';
const STORAGE_PROFILE_KEY = 'pz_studio_profile_v1';
const STORAGE_TOKEN_KEY = 'pz_studio_gh_token';

const seed = window.__STUDIO_SEED__ || {
  basePath: '',
  repo: 'pzhang15/second-order-blog',
  liveSiteUrl: typeof window !== 'undefined' ? window.location.origin : '',
  items: [],
  images: [],
  profile: { nowUpdated: todayStr().slice(0, 7), nowItems: { zh: [], en: [] }, projects: { zh: [], en: [] } },
};

const BASE_PATH = (seed.basePath || '').replace(/\/$/, '');
const REPO = seed.repo || 'pzhang15/second-order-blog';

function withBasePath(p: string): string {
  if (!p || /^(https?:|data:|blob:|mailto:|#)/.test(p)) return p;
  const norm = p.startsWith('/') ? p : `/${p}`;
  if (BASE_PATH && (norm === BASE_PATH || norm.startsWith(`${BASE_PATH}/`))) return norm;
  return `${BASE_PATH}${norm}`;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function createFreshDraft(kind: ContentKind = 'writing', langScope: LangScope = 'zh'): StudioDraft {
  const stamp = todayStr();
  return {
    kind,
    langScope,
    activeLang: langScope === 'en' ? 'en' : 'zh',
    slug: '',
    translationKey: '',
    pillar: 'second-order',
    status: kind === 'writing' ? 'evergreen' : 'budding',
    featured: false,
    publishedAt: stamp,
    coverImage: kind === 'writing' ? '/images/second-order-motif.svg' : '',
    zh: {
      title: '',
      description: '',
      tagsText: kind === 'writing' ? 'Second-Order Effects, AI Systems' : '',
      body:
        kind === 'writing'
          ? '## 一阶技术突破\n\n在这里写下对底层模型或工程系统演进的一阶观察……\n\n## 二阶人文与产品涟漪\n\n当一阶效率阻力消失之后，人类协作或认知结构会发生怎样的隐秘迁移？\n'
          : '',
    },
    en: {
      title: '',
      description: '',
      tagsText: kind === 'writing' ? 'Second-Order Effects, AI Systems' : '',
      body:
        kind === 'writing'
          ? '## First-Order System Shift\n\nOutline the underlying architectural or technical transition...\n\n## Second-Order Human Ripples\n\nWhat happens to judgment, workflows, or agency once first-order friction disappears?\n'
          : '',
    },
  };
}

// State
let engineMode: 'local' | 'github' = 'github';
let localApiPrefix = `${BASE_PATH}/__studio/api`;
let ghToken = localStorage.getItem(STORAGE_TOKEN_KEY) || '';
let ghUser = '';
let libraryItems: ContentEntry[] = [...(seed.items || [])];
let availableImages: string[] = [...(seed.images || [])];
let stagedAssets: StagedAsset[] = [];
let libFilter: 'all' | 'writing' | 'notes' = 'all';
let selectedLibraryGroupKey = '';
let selectedExistingPaths: string[] = [];
let studioMode: StudioMode = 'writing';
let profileLang: Lang = 'zh';
let bilingualEditMode: 'parallel' | 'zh' | 'en' = 'parallel';
let lastFocusedParallelLang: Lang = 'zh';
let editorViewMode: 'write' | 'split' | 'preview' = window.innerWidth > 1180 ? 'split' : 'write';
let publishStrategy: PublishStrategy = 'direct';
let pollTimer: number | null = null;
let lastCommitSha = '';
let lastPublishedUrl = '';

let profileData: ProfileData = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.nowItems && parsed.projects) return parsed as ProfileData;
    }
  } catch {}
  return JSON.parse(
    JSON.stringify(
      seed.profile || {
        nowUpdated: todayStr().slice(0, 7),
        nowItems: { zh: [], en: [] },
        projects: { zh: [], en: [] },
      }
    )
  );
})();

let draft: StudioDraft = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.zh && parsed.en) return parsed as StudioDraft;
    }
  } catch {}
  return createFreshDraft('writing', 'zh');
})();

// Helpers
function slugifyTitle(input: string, fallbackPrefix = 'note'): string {
  const ascii = input
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  if (ascii.length >= 3) return ascii;
  const timeCode = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
  return `${fallbackPrefix}-${timeCode}`;
}

function estimateReadingMinutes(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
  const mins = Math.ceil(cjk / 380 + words / 210);
  return Math.max(1, mins);
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function parseFrontmatterBrowser(rawContent: string): { meta: Record<string, any>; body: string } {
  const match = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: rawContent };
  const meta: Record<string, any> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!m) continue;
    let val: any = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      try {
        val = val.startsWith('"') ? JSON.parse(val) : val.slice(1, -1);
      } catch {
        val = val.slice(1, -1);
      }
    } else if (val === 'true') val = true;
    else if (val === 'false') val = false;
    else if (/^\d+$/.test(val)) val = Number(val);
    else if (val.startsWith('[') && val.endsWith(']')) {
      try {
        val = JSON.parse(val.replace(/'/g, '"'));
      } catch {
        val = [];
      }
    }
    meta[m[1]] = val;
  }
  return { meta, body: (match[2] || '').replace(/^\s+/, '') };
}

function buildMarkdownFile(d: StudioDraft, lang: Lang): { path: string; content: string } {
  const loc = d[lang];
  const slug =
    d.slug.trim() ||
    slugifyTitle(d.en.title || d.zh.title, d.kind === 'writing' ? 'essay' : 'signal');
  const transKey = d.translationKey.trim() || slug;

  if (d.kind === 'notes') {
    const summaryText = (loc.description || loc.body || '').trim().replace(/\s+/g, ' ');
    const lines = [
      '---',
      `title: ${JSON.stringify(loc.title.trim() || 'Untitled Signal')}`,
      `lang: ${JSON.stringify(lang)}`,
      `pillar: ${JSON.stringify(d.pillar)}`,
      `publishedAt: ${d.publishedAt || todayStr()}`,
      `summary: ${JSON.stringify(summaryText)}`,
      '---',
      '',
    ];
    if (loc.body.trim() && loc.description.trim()) {
      lines.push(loc.body.trim(), '');
    }
    return {
      path: `src/content/notes/${lang}/${slug}.md`,
      content: lines.join('\n'),
    };
  }

  // Writing (.mdx)
  const tags = loc.tagsText
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
  let body = loc.body.trim();
  const imports: string[] = [];
  if (body.includes('<Callout') && !/import\s+Callout\s+from/.test(body)) {
    imports.push("import Callout from '../../../components/Callout.astro';");
  }
  if (body.includes('<SecondOrderExplorer') && !/import\s+SecondOrderExplorer\s+from/.test(body)) {
    imports.push("import SecondOrderExplorer from '../../../components/SecondOrderExplorer.astro';");
  }

  const readMins = estimateReadingMinutes(body);
  const fm = [
    '---',
    `title: ${JSON.stringify(loc.title.trim() || 'Untitled Essay')}`,
    `description: ${JSON.stringify(loc.description.trim() || '')}`,
    `lang: ${JSON.stringify(lang)}`,
    `slugKey: ${JSON.stringify(slug)}`,
    `translationKey: ${JSON.stringify(transKey)}`,
    `pillar: ${JSON.stringify(d.pillar)}`,
    `status: ${JSON.stringify(d.status)}`,
    `featured: ${d.featured ? 'true' : 'false'}`,
    `readingMinutes: ${readMins}`,
    `publishedAt: ${d.publishedAt || todayStr()}`,
  ];
  if (d.coverImage.trim()) {
    fm.push(`coverImage: ${JSON.stringify(d.coverImage.trim())}`);
  }
  fm.push(`tags: [${tags.map((t) => JSON.stringify(t)).join(', ')}]`, '---', '');

  if (imports.length > 0) {
    fm.push(...imports, '');
  }
  fm.push(body, '');

  return {
    path: `src/content/writing/${lang}/${slug}.mdx`,
    content: fm.join('\n'),
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInlineMd(line: string): string {
  let out = escapeHtml(line);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
    const staged = stagedAssets.find((a) => `/${a.path.replace(/^public\//, '')}` === src);
    const resolved = staged ? staged.previewUrl : withBasePath(src);
    return `<img src="${resolved}" alt="${alt}" style="border-radius: 14px; margin: 14px 0;" />`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" style="text-decoration: underline;">$1</a>');
  return out;
}

function renderMarkdownPreview(d: StudioDraft, langOverride?: Lang): string {
  const lang = langOverride || d.activeLang;
  const loc = d[lang];
  const pillarMap: Record<Pillar, string> = {
    'ai-research': lang === 'zh' ? 'AI 技术研究' : 'AI Research',
    product: lang === 'zh' ? '产品思考' : 'Product Thinking',
    'second-order': lang === 'zh' ? '二阶人文思考' : '2nd-Order Humanities',
  };

  if (d.kind === 'notes') {
    const summary = loc.description || loc.body || (lang === 'zh' ? '在此输入思考切片内容…' : 'Write your signal observation...');
    return `
      <div class="surface-panel" style="max-width: 640px; margin: 0 auto;">
        <div class="essay-meta-row">
          <span class="pillar-tag ${d.pillar}">${pillarMap[d.pillar]}</span>
          <span>${escapeHtml(d.publishedAt || todayStr())}</span>
        </div>
        <h2 style="font-family: var(--font-serif); font-size: 1.32rem; margin: 0 0 10px;">
          ${escapeHtml(loc.title || (lang === 'zh' ? '未命名思考切片' : 'Untitled Signal'))}
        </h2>
        <p class="signal-body">${formatInlineMd(summary)}</p>
      </div>
    `;
  }

  // Strip ESM imports & render custom MDX Callout / SecondOrderExplorer blocks
  let src = loc.body.replace(/^import\s+[^\n]+;\s*$/gm, '').trim();

  const callouts: string[] = [];
  src = src.replace(/<Callout(?:\s+label="([^"]*)")?\s*>([\s\S]*?)<\/Callout>/g, (_m, label, inner) => {
    const idx = callouts.length;
    callouts.push(`
      <aside class="editorial-callout">
        <div class="editorial-callout-label">${escapeHtml(label || 'SECOND-ORDER NOTE')}</div>
        <div>${formatInlineMd(inner.trim())}</div>
      </aside>
    `);
    return `@@CALLOUT_${idx}@@`;
  });

  src = src.replace(/<SecondOrderExplorer[^>]*\/>/g, () => {
    const idx = callouts.length;
    callouts.push(`
      <section class="ripple-widget">
        <div class="editorial-callout-label">INTERACTIVE MODEL · 1ST-ORDER → PRODUCT → 2ND-ORDER</div>
        <p style="margin: 6px 0 0; font-size: 0.88rem; color: var(--ink-secondary);">
          ${lang === 'zh' ? '交互式二阶推演组件（将在构建后激活完整三栏切换交互）' : 'Interactive 3-stage SecondOrderExplorer widget (active on published page)'}
        </p>
      </section>
    `);
    return `@@CALLOUT_${idx}@@`;
  });

  const lines = src.split(/\r?\n/);
  const htmlParts: string[] = [];
  let inCode = false;
  let codeBuf: string[] = [];
  let tableBuf: string[] = [];

  const flushTable = () => {
    if (tableBuf.length < 2) {
      tableBuf.forEach((r) => htmlParts.push(`<p>${formatInlineMd(r)}</p>`));
      tableBuf = [];
      return;
    }
    const parseRow = (r: string) =>
      r
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((c) => formatInlineMd(c.trim()));
    const headers = parseRow(tableBuf[0]);
    const bodyRows = tableBuf.slice(2).map(parseRow);
    htmlParts.push(
      `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${bodyRows
        .map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`
    );
    tableBuf = [];
  };

  for (const rawLine of lines) {
    if (rawLine.trim().startsWith('```')) {
      if (tableBuf.length) flushTable();
      if (!inCode) {
        inCode = true;
        codeBuf = [];
      } else {
        inCode = false;
        htmlParts.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(rawLine);
      continue;
    }
    if (rawLine.trim().startsWith('|') && rawLine.trim().endsWith('|')) {
      tableBuf.push(rawLine);
      continue;
    } else if (tableBuf.length) {
      flushTable();
    }

    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const calloutMatch = trimmed.match(/^@@CALLOUT_(\d+)@@$/);
    if (calloutMatch) {
      htmlParts.push(callouts[Number(calloutMatch[1])] || '');
    } else if (trimmed.startsWith('### ')) {
      htmlParts.push(`<h3>${formatInlineMd(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      htmlParts.push(`<h2>${formatInlineMd(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      htmlParts.push(`<h2>${formatInlineMd(trimmed.slice(2))}</h2>`);
    } else if (trimmed.startsWith('> ')) {
      htmlParts.push(`<blockquote>${formatInlineMd(trimmed.slice(2))}</blockquote>`);
    } else if (/^[-*]\s+/.test(trimmed)) {
      htmlParts.push(`<p style="margin-bottom: 0.55em;">• ${formatInlineMd(trimmed.replace(/^[-*]\s+/, ''))}</p>`);
    } else if (/^\d+\.\s+/.test(trimmed)) {
      htmlParts.push(`<p style="margin-bottom: 0.55em;">${formatInlineMd(trimmed)}</p>`);
    } else {
      htmlParts.push(`<p>${formatInlineMd(trimmed)}</p>`);
    }
  }
  if (tableBuf.length) flushTable();

  const stagedCover = stagedAssets.find((a) => `/${a.path.replace(/^public\//, '')}` === d.coverImage);
  const coverSrc = stagedCover ? stagedCover.previewUrl : d.coverImage ? withBasePath(d.coverImage) : '';

  return `
    <article>
      <header style="margin-bottom: 22px;">
        <div class="essay-meta-row">
          <span class="pillar-tag ${d.pillar}">${pillarMap[d.pillar]}</span>
          <span>${escapeHtml(d.publishedAt || todayStr())}</span>
          <span>· ${estimateReadingMinutes(loc.body)} ${lang === 'zh' ? '分钟阅读' : 'min read'}</span>
        </div>
        <h1 class="article-title" style="font-size: 1.75rem; margin-bottom: 10px;">
          ${escapeHtml(loc.title || (lang === 'zh' ? '未命名深度文章' : 'Untitled Essay'))}
        </h1>
        ${loc.description ? `<p class="article-subtitle" style="font-size: 1rem;">${escapeHtml(loc.description)}</p>` : ''}
      </header>
      ${coverSrc ? `<figure class="article-cover" style="margin-bottom: 24px;"><img src="${coverSrc}" alt="Cover" /></figure>` : ''}
      <div class="prose">${htmlParts.join('\n')}</div>
    </article>
  `;
}

// GitHub Cloud API Helpers
async function ghApiFetch(endpoint: string, init: RequestInit = {}) {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    ...(init.headers as Record<string, string> || {}),
  };
  if (ghToken) {
    headers.Authorization = `Bearer ${ghToken}`;
  }
  const url = endpoint.startsWith('http') ? endpoint : `https://api.github.com${endpoint}`;
  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `GitHub API HTTP ${res.status}`);
  }
  return data;
}

async function publishViaGitHubApi(payload: {
  strategy: PublishStrategy;
  commitMessage: string;
  prTitle: string;
  prBody: string;
  branchName: string;
  files: { path: string; content: string }[];
  assets: StagedAsset[];
}) {
  if (!ghToken) {
    openTokenModal();
    throw new Error('请先配置 GitHub Token 以启用在线/手机端直接发布');
  }

  const mainRef = await ghApiFetch(`/repos/${REPO}/git/ref/heads/main`);
  const baseCommitSha: string = mainRef.object.sha;
  const baseCommit = await ghApiFetch(`/repos/${REPO}/git/commits/${baseCommitSha}`);
  const baseTreeSha: string = baseCommit.tree.sha;

  const treeEntries: { path: string; mode: string; type: string; sha: string }[] = [];

  for (const asset of payload.assets) {
    const blob = await ghApiFetch(`/repos/${REPO}/git/blobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: asset.base64, encoding: 'base64' }),
    });
    treeEntries.push({ path: asset.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  for (const file of payload.files) {
    const blob = await ghApiFetch(`/repos/${REPO}/git/blobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: utf8ToBase64(file.content), encoding: 'base64' }),
    });
    treeEntries.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  const newTree = await ghApiFetch(`/repos/${REPO}/git/trees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
  });

  const newCommit = await ghApiFetch(`/repos/${REPO}/git/commits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: payload.commitMessage,
      tree: newTree.sha,
      parents: [baseCommitSha],
    }),
  });

  if (payload.strategy === 'direct') {
    await ghApiFetch(`/repos/${REPO}/git/refs/heads/main`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha: newCommit.sha, force: false }),
    });
    return {
      ok: true,
      strategy: 'direct' as const,
      branch: 'main',
      commitSha: String(newCommit.sha).slice(0, 7),
    };
  } else {
    const branch = payload.branchName.replace(/[^A-Za-z0-9/_-]/g, '-');
    try {
      await ghApiFetch(`/repos/${REPO}/git/refs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: newCommit.sha }),
      });
    } catch {
      await ghApiFetch(`/repos/${REPO}/git/refs/heads/${branch}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sha: newCommit.sha, force: true }),
      });
    }

    const pr = await ghApiFetch(`/repos/${REPO}/pulls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.prTitle,
        body: payload.prBody,
        head: branch,
        base: 'main',
      }),
    });

    return {
      ok: true,
      strategy: 'pr' as const,
      branch,
      commitSha: String(newCommit.sha).slice(0, 7),
      prUrl: pr.html_url as string,
    };
  }
}

async function deleteViaGitHubApi(payload: {
  paths: string[];
  strategy: PublishStrategy;
  commitMessage: string;
}) {
  if (!ghToken) {
    openTokenModal();
    throw new Error('请先绑定 GitHub Token');
  }
  const mainRef = await ghApiFetch(`/repos/${REPO}/git/ref/heads/main`);
  const baseCommitSha: string = mainRef.object.sha;
  const baseCommit = await ghApiFetch(`/repos/${REPO}/git/commits/${baseCommitSha}`);
  const baseTreeSha: string = baseCommit.tree.sha;

  const treeEntries = payload.paths.map((p) => ({
    path: p,
    mode: '100644',
    type: 'blob',
    sha: null,
  }));

  const newTree = await ghApiFetch(`/repos/${REPO}/git/trees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
  });

  const newCommit = await ghApiFetch(`/repos/${REPO}/git/commits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: payload.commitMessage,
      tree: newTree.sha,
      parents: [baseCommitSha],
    }),
  });

  if (payload.strategy === 'direct') {
    await ghApiFetch(`/repos/${REPO}/git/refs/heads/main`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha: newCommit.sha, force: false }),
    });
    return { ok: true, strategy: 'direct' as const, commitSha: String(newCommit.sha).slice(0, 7) };
  }

  const branch = `archive/remove-${Date.now().toString(36)}`;
  await ghApiFetch(`/repos/${REPO}/git/refs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: newCommit.sha }),
  });
  const pr = await ghApiFetch(`/repos/${REPO}/pulls`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: payload.commitMessage,
      body: `Archived via **2° Editorial Studio**.\n\nRemoved:\n${payload.paths.map((p) => `- \`${p}\``).join('\n')}`,
      head: branch,
      base: 'main',
    }),
  });
  return {
    ok: true,
    strategy: 'pr' as const,
    commitSha: String(newCommit.sha).slice(0, 7),
    prUrl: pr.html_url as string,
  };
}

async function refreshRemoteLibraryFromGitHub() {
  try {
    const treeData = await ghApiFetch(`/repos/${REPO}/git/trees/main?recursive=1`);
    const tree = treeData.tree || [];
    const profileNode = tree.find((n: any) => n.type === 'blob' && n.path === 'src/data/profile.json');
    if (profileNode) {
      try {
        const pBlob = await ghApiFetch(`/repos/${REPO}/git/blobs/${profileNode.sha}`);
        const parsedProfile = JSON.parse(base64ToUtf8(pBlob.content || '{}'));
        if (parsedProfile && parsedProfile.nowItems && parsedProfile.projects) {
          profileData = parsedProfile;
          if (studioMode === 'profile') renderProfileEditor();
        }
      } catch {}
    }

    const contentNodes = tree.filter(
      (n: any) =>
        n.type === 'blob' &&
        /^src\/content\/(writing|notes)\/(zh|en)\/[^/]+\.(md|mdx)$/.test(n.path)
    );
    const loaded: ContentEntry[] = await Promise.all(
      contentNodes.map(async (node: any) => {
        const blob = await ghApiFetch(`/repos/${REPO}/git/blobs/${node.sha}`);
        const raw = base64ToUtf8(blob.content || '');
        const { meta, body } = parseFrontmatterBrowser(raw);
        const parts = String(node.path).split('/');
        const kind = parts[2] as ContentKind;
        const lang = parts[3] as Lang;
        const fileSlug = parts[4].replace(/\.(md|mdx)$/, '');
        return {
          id: `${kind}:${lang}:${fileSlug}`,
          kind,
          lang,
          path: node.path,
          slug: meta.slugKey || fileSlug,
          translationKey: meta.translationKey || fileSlug,
          title: meta.title || fileSlug,
          description: meta.description || meta.summary || '',
          pillar: (meta.pillar as Pillar) || 'second-order',
          status: (meta.status as PostStatus) || 'evergreen',
          featured: Boolean(meta.featured),
          readingMinutes: Number(meta.readingMinutes || 6),
          publishedAt: String(meta.publishedAt || todayStr()).slice(0, 10),
          coverImage: meta.coverImage || '',
          tags: Array.isArray(meta.tags) ? meta.tags : [],
          body,
        };
      })
    );
    loaded.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    if (loaded.length > 0) {
      libraryItems = loaded;
      renderLibraryList();
    }
  } catch {}
}

// DOM Binding & UI Updates
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function saveDraftToStorage() {
  try {
    localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(draft));
    const saveEl = el('studio-save-indicator');
    if (saveEl) {
      const t = new Date().toTimeString().slice(0, 8);
      saveEl.textContent = `本地草稿已暂存 ${t}`;
    }
  } catch {}
}

function showFeedback(type: 'ok' | 'err' | 'info', html: string) {
  const box = el('studio-feedback');
  if (!box) return;
  box.className = `studio-feedback-box visible ${type}`;
  box.innerHTML = html;
}

function updateEngineBadge() {
  const dot = el('engine-status-dot');
  const text = el('engine-status-label');
  if (!dot || !text) return;

  if (engineMode === 'local') {
    dot.className = 'engine-dot ready';
    text.textContent = '本地全栈引擎 · Git & Astro CLI';
  } else if (ghToken) {
    dot.className = 'engine-dot ready';
    text.textContent = ghUser ? `GitHub 直连 · @${ghUser}` : 'GitHub API 已连接';
  } else {
    dot.className = 'engine-dot warn';
    text.textContent = '在线/手机模式 · 点击绑定 Token';
  }
}

function renderLibraryList() {
  const listEl = el('studio-library-list');
  const searchInput = el<HTMLInputElement>('studio-library-search');
  if (!listEl) return;

  const q = (searchInput?.value || '').trim().toLowerCase();
  const grouped = new Map<string, { key: string; kind: ContentKind; primary: ContentEntry; langs: Map<Lang, ContentEntry> }>();

  for (const item of libraryItems) {
    if (libFilter !== 'all' && item.kind !== libFilter) continue;
    const groupKey = `${item.kind}:${item.kind === 'writing' ? item.translationKey || item.slug : item.slug}`;
    if (!grouped.has(groupKey)) {
      grouped.set(groupKey, {
        key: groupKey,
        kind: item.kind,
        primary: item,
        langs: new Map([[item.lang, item]]),
      });
    } else {
      const g = grouped.get(groupKey)!;
      g.langs.set(item.lang, item);
      if (item.lang === 'zh') g.primary = item;
    }
  }

  const groups = Array.from(grouped.values()).filter((g) => {
    if (!q) return true;
    for (const entry of g.langs.values()) {
      if (`${entry.title} ${entry.description} ${entry.slug}`.toLowerCase().includes(q)) return true;
    }
    return false;
  });

  if (groups.length === 0) {
    listEl.innerHTML = `<div style="padding: 24px 12px; text-align: center; font-size: 0.82rem; color: var(--ink-muted);">暂无匹配内容</div>`;
    return;
  }

  listEl.innerHTML = groups
    .map((g) => {
      const p = g.primary;
      const langBadges = Array.from(g.langs.keys())
        .map((l) => `<span class="lang-mini">${l.toUpperCase()}</span>`)
        .join('');
      const kindBadge = g.kind === 'writing' ? '长文' : '切片';
      return `
        <button type="button" class="library-item ${selectedLibraryGroupKey === g.key ? 'active' : ''}" data-group-key="${escapeHtml(g.key)}">
          <div class="library-item-top">
            <span>${kindBadge} · ${escapeHtml(p.publishedAt)}</span>
            <span class="lang-mini-pills">${langBadges}</span>
          </div>
          <div class="library-item-title">${escapeHtml(p.title)}</div>
        </button>
      `;
    })
    .join('');

  listEl.querySelectorAll<HTMLButtonElement>('[data-group-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-group-key') || '';
      const group = grouped.get(key);
      if (!group) return;
      selectedLibraryGroupKey = key;
      loadGroupIntoDraft(group.kind, group.langs);
      renderLibraryList();
      setMobileTab('write');
    });
  });
}

function loadGroupIntoDraft(kind: ContentKind, langs: Map<Lang, ContentEntry>) {
  const zhEntry = langs.get('zh');
  const enEntry = langs.get('en');
  const primary = zhEntry || enEntry!;
  const scope: LangScope = zhEntry && enEntry ? 'bilingual' : zhEntry ? 'zh' : 'en';

  draft = {
    kind,
    langScope: scope,
    activeLang: zhEntry ? 'zh' : 'en',
    slug: primary.slug,
    translationKey: primary.translationKey || primary.slug,
    pillar: primary.pillar,
    status: primary.status,
    featured: primary.featured,
    publishedAt: primary.publishedAt,
    coverImage: primary.coverImage || '',
    zh: zhEntry
      ? {
          title: zhEntry.title,
          description: zhEntry.description,
          tagsText: zhEntry.tags.join(', '),
          body: zhEntry.body,
        }
      : { title: '', description: '', tagsText: primary.tags.join(', '), body: '' },
    en: enEntry
      ? {
          title: enEntry.title,
          description: enEntry.description,
          tagsText: enEntry.tags.join(', '),
          body: enEntry.body,
        }
      : { title: '', description: '', tagsText: primary.tags.join(', '), body: '' },
  };
  studioMode = kind;
  selectedExistingPaths = Array.from(langs.values()).map((e) => e.path);
  el<HTMLInputElement>('field-commit-msg').dataset.userEdited = '';
  syncFormFromDraft();
  saveDraftToStorage();
}

function saveProfileToStorage() {
  try {
    localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profileData));
    const saveEl = el('studio-save-indicator');
    if (saveEl) {
      const t = new Date().toTimeString().slice(0, 8);
      saveEl.textContent = `名片草稿已暂存 ${t}`;
    }
  } catch {}
}

function renderProfileEditor() {
  const updInput = el<HTMLInputElement>('profile-now-updated');
  if (updInput) updInput.value = profileData.nowUpdated || todayStr().slice(0, 7);

  document.querySelectorAll<HTMLButtonElement>('[data-profile-lang]').forEach((b) => {
    b.classList.toggle('active', b.dataset.profileLang === profileLang);
  });

  const nowContainer = el('profile-now-list');
  if (nowContainer) {
    const list = profileData.nowItems[profileLang] || [];
    nowContainer.innerHTML = list
      .map(
        (item, idx) => `
      <div class="profile-edit-card">
        <div class="profile-edit-card-head">
          <span>NOW #0${idx + 1} (${profileLang.toUpperCase()})</span>
          <button type="button" class="danger-text-btn" data-remove-now="${idx}">移除</button>
        </div>
        <input type="text" class="studio-input" data-now-label="${idx}" value="${escapeHtml(item.label)}" placeholder="主题标题（例如：正在深潜的研究课题）" />
        <textarea class="studio-textarea-sm" rows="2" data-now-detail="${idx}" placeholder="具体近况描述...">${escapeHtml(item.detail)}</textarea>
      </div>
    `
      )
      .join('');

    nowContainer.querySelectorAll<HTMLInputElement>('[data-now-label]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.nowLabel);
        profileData.nowItems[profileLang][i].label = inp.value;
        saveProfileToStorage();
      });
    });
    nowContainer.querySelectorAll<HTMLTextAreaElement>('[data-now-detail]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const i = Number(ta.dataset.nowDetail);
        profileData.nowItems[profileLang][i].detail = ta.value;
        saveProfileToStorage();
      });
    });
    nowContainer.querySelectorAll<HTMLButtonElement>('[data-remove-now]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.removeNow);
        profileData.nowItems[profileLang].splice(i, 1);
        saveProfileToStorage();
        renderProfileEditor();
      });
    });
  }

  const projContainer = el('profile-projects-list');
  if (projContainer) {
    const list = profileData.projects[profileLang] || [];
    projContainer.innerHTML = list
      .map(
        (proj, idx) => `
      <div class="profile-edit-card">
        <div class="profile-edit-card-head">
          <span>PROJECT #0${idx + 1} (${profileLang.toUpperCase()})</span>
          <button type="button" class="danger-text-btn" data-remove-proj="${idx}">移除</button>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <input type="text" class="studio-input" data-proj-title="${idx}" value="${escapeHtml(proj.title)}" placeholder="项目名称" />
          <input type="text" class="studio-input" data-proj-period="${idx}" value="${escapeHtml(proj.period)}" placeholder="2026 · Category" />
        </div>
        <textarea class="studio-textarea-sm" rows="2" data-proj-summary="${idx}" placeholder="一句话介绍该项目...">${escapeHtml(proj.summary)}</textarea>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <input type="text" class="studio-input" data-proj-tags="${idx}" value="${escapeHtml((proj.tags || []).join(', '))}" placeholder="Tags（逗号分隔）" />
          <input type="url" class="studio-input" data-proj-href="${idx}" value="${escapeHtml(proj.href)}" placeholder="https://github.com/..." />
        </div>
      </div>
    `
      )
      .join('');

    projContainer.querySelectorAll<HTMLInputElement>('[data-proj-title]').forEach((inp) => {
      inp.addEventListener('input', () => {
        profileData.projects[profileLang][Number(inp.dataset.projTitle)].title = inp.value;
        saveProfileToStorage();
      });
    });
    projContainer.querySelectorAll<HTMLInputElement>('[data-proj-period]').forEach((inp) => {
      inp.addEventListener('input', () => {
        profileData.projects[profileLang][Number(inp.dataset.projPeriod)].period = inp.value;
        saveProfileToStorage();
      });
    });
    projContainer.querySelectorAll<HTMLTextAreaElement>('[data-proj-summary]').forEach((ta) => {
      ta.addEventListener('input', () => {
        profileData.projects[profileLang][Number(ta.dataset.projSummary)].summary = ta.value;
        saveProfileToStorage();
      });
    });
    projContainer.querySelectorAll<HTMLInputElement>('[data-proj-tags]').forEach((inp) => {
      inp.addEventListener('input', () => {
        profileData.projects[profileLang][Number(inp.dataset.projTags)].tags = inp.value
          .split(/[,，]/)
          .map((t) => t.trim())
          .filter(Boolean);
        saveProfileToStorage();
      });
    });
    projContainer.querySelectorAll<HTMLInputElement>('[data-proj-href]').forEach((inp) => {
      inp.addEventListener('input', () => {
        profileData.projects[profileLang][Number(inp.dataset.projHref)].href = inp.value;
        saveProfileToStorage();
      });
    });
    projContainer.querySelectorAll<HTMLButtonElement>('[data-remove-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        profileData.projects[profileLang].splice(Number(btn.dataset.removeProj), 1);
        saveProfileToStorage();
        renderProfileEditor();
      });
    });
  }
}

function getCurrentPendingFiles(): { path: string; content: string }[] {
  if (studioMode === 'profile') {
    return [
      {
        path: 'src/data/profile.json',
        content: JSON.stringify(profileData, null, 2) + '\n',
      },
    ];
  }
  const langs: Lang[] =
    draft.langScope === 'bilingual' ? ['zh', 'en'] : [draft.langScope];
  return langs.map((l) => buildMarkdownFile(draft, l));
}

function openSourcePreviewModal() {
  const modal = el('studio-source-modal');
  const listEl = el('studio-source-list');
  if (!modal || !listEl) return;
  const files = getCurrentPendingFiles();
  listEl.innerHTML = files
    .map(
      (f, idx) => `
    <div class="source-preview-block">
      <div class="source-preview-head">
        <span>${escapeHtml(f.path)}</span>
        <button type="button" class="studio-icon-btn" style="height: 24px; padding: 0 10px; font-size: 0.72rem;" data-download-src="${idx}">下载备份</button>
      </div>
      <pre class="source-preview-code">${escapeHtml(f.content)}</pre>
    </div>
  `
    )
    .join('');

  listEl.querySelectorAll<HTMLButtonElement>('[data-download-src]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = files[Number(btn.dataset.downloadSrc)];
      if (!f) return;
      const blob = new Blob([f.content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.path.split('/').pop() || 'draft.mdx';
      a.click();
      URL.revokeObjectURL(url);
    });
  });

  modal.classList.add('open');
}

function syncFormFromDraft() {
  const isProfile = studioMode === 'profile';

  // Kind buttons
  document.querySelectorAll<HTMLButtonElement>('[data-kind-btn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.kindBtn === studioMode);
  });

  // Toggle profile panel vs manuscript editor
  const metaGrid = el('manuscript-meta-grid');
  const toolbarEl = el('markdown-toolbar');
  const stage = el('manuscript-stage');
  const parallelEditor = el('parallel-editor-stage');
  const parallelPreview = el('parallel-preview-stage');
  const profilePanel = el('profile-editor-panel');
  const langScopeGroup = el('lang-scope-group');
  const viewGroup = el('editor-view-group');
  const deleteBtn = el('btn-delete-current');

  if (deleteBtn) {
    deleteBtn.style.display = !isProfile && selectedExistingPaths.length > 0 ? 'block' : 'none';
  }

  if (isProfile) {
    if (metaGrid) metaGrid.style.display = 'none';
    if (toolbarEl) toolbarEl.style.display = 'none';
    if (stage) stage.style.display = 'none';
    if (parallelEditor) parallelEditor.style.display = 'none';
    if (parallelPreview) parallelPreview.style.display = 'none';
    if (langScopeGroup) langScopeGroup.style.display = 'none';
    if (viewGroup) viewGroup.style.display = 'none';
    if (el('bilingual-edit-switcher')) el('bilingual-edit-switcher').style.display = 'none';
    if (profilePanel) profilePanel.style.display = 'flex';
    renderProfileEditor();
    updatePreviewAndStats();
    return;
  }

  if (profilePanel) profilePanel.style.display = 'none';
  if (metaGrid) metaGrid.style.display = 'grid';
  if (langScopeGroup) langScopeGroup.style.display = 'inline-flex';
  if (viewGroup) viewGroup.style.display = '';

  // Lang scope buttons
  document.querySelectorAll<HTMLButtonElement>('[data-scope-btn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.scopeBtn === draft.langScope);
  });

  if (draft.langScope === 'zh') draft.activeLang = 'zh';
  if (draft.langScope === 'en') draft.activeLang = 'en';

  const isParallelMode = draft.langScope === 'bilingual' && bilingualEditMode === 'parallel';

  // Active editing language switch (visible when bilingual)
  const biSwitch = el('bilingual-edit-switcher');
  if (biSwitch) {
    biSwitch.style.display = draft.langScope === 'bilingual' ? 'inline-flex' : 'none';
    const currentBiKey = bilingualEditMode === 'parallel' ? 'parallel' : draft.activeLang;
    biSwitch.querySelectorAll<HTMLButtonElement>('[data-edit-lang]').forEach((b) => {
      b.classList.toggle('active', b.dataset.editLang === currentBiKey);
    });
  }

  // View mode buttons
  document.querySelectorAll<HTMLButtonElement>('[data-view-btn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.viewBtn === editorViewMode);
  });

  // Hide duplicate single-lang title/desc/tags inputs when in Parallel ZH || EN mode
  const titleWrap = el('field-title')?.closest('.studio-field') as HTMLElement | null;
  const descWrap = el('field-description')?.closest('.studio-field') as HTMLElement | null;
  const tagsWrap = el('field-tags')?.closest('.studio-field') as HTMLElement | null;
  if (titleWrap) titleWrap.style.display = isParallelMode ? 'none' : '';
  if (descWrap) descWrap.style.display = isParallelMode ? 'none' : '';

  // Toggle writing-only fields vs notes fields
  const isWriting = draft.kind === 'writing';
  document.querySelectorAll<HTMLElement>('.writing-only-field').forEach((f) => {
    f.style.display = isWriting ? '' : 'none';
  });
  if (tagsWrap) tagsWrap.style.display = isWriting && !isParallelMode ? '' : 'none';

  const writeWrap = el('manuscript-write-wrap');
  const previewWrap = el('manuscript-preview-wrap');
  if (isParallelMode) {
    if (stage) stage.style.display = 'none';
    if (parallelEditor) parallelEditor.style.display = editorViewMode === 'preview' ? 'none' : 'grid';
    if (parallelPreview) parallelPreview.style.display = editorViewMode === 'write' ? 'none' : 'grid';

    el<HTMLInputElement>('p-zh-title').value = draft.zh.title;
    el<HTMLInputElement>('p-zh-desc').value = draft.zh.description;
    el<HTMLInputElement>('p-zh-tags').value = draft.zh.tagsText;
    el<HTMLTextAreaElement>('p-zh-body').value = draft.zh.body;

    el<HTMLInputElement>('p-en-title').value = draft.en.title;
    el<HTMLInputElement>('p-en-desc').value = draft.en.description;
    el<HTMLInputElement>('p-en-tags').value = draft.en.tagsText;
    el<HTMLTextAreaElement>('p-en-body').value = draft.en.body;
  } else {
    if (parallelEditor) parallelEditor.style.display = 'none';
    if (parallelPreview) parallelPreview.style.display = 'none';
    if (stage && writeWrap && previewWrap) {
      stage.style.display = 'grid';
      stage.classList.toggle('split-view', editorViewMode === 'split');
      writeWrap.style.display = editorViewMode === 'preview' ? 'none' : 'flex';
      previewWrap.style.display = editorViewMode === 'write' ? 'none' : 'block';
    }
  }

  const descLabel = el('field-desc-label');
  if (descLabel) {
    descLabel.textContent = isWriting
      ? `摘要论点 (${draft.activeLang.toUpperCase()} DESCRIPTION)`
      : `思考切片正文 (${draft.activeLang.toUpperCase()} SIGNAL SUMMARY)`;
  }

  const loc = draft[draft.activeLang];
  el<HTMLInputElement>('field-title').value = loc.title;
  el<HTMLInputElement>('field-description').value = loc.description;
  el<HTMLInputElement>('field-slug').value = draft.slug;
  el<HTMLSelectElement>('field-pillar').value = draft.pillar;
  el<HTMLSelectElement>('field-status').value = draft.status;
  el<HTMLInputElement>('field-date').value = draft.publishedAt;
  el<HTMLInputElement>('field-tags').value = loc.tagsText;
  el<HTMLInputElement>('field-cover').value = draft.coverImage;
  el<HTMLInputElement>('field-featured').checked = draft.featured;
  el<HTMLTextAreaElement>('field-body').value = loc.body;

  if (toolbarEl) toolbarEl.style.display = isWriting ? 'flex' : 'none';
  el<HTMLTextAreaElement>('field-body').placeholder = isWriting
    ? draft.activeLang === 'zh'
      ? '开始撰写正文（支持 Markdown、表格与 MDX 组件）…'
      : 'Begin drafting in Markdown / MDX...'
    : draft.activeLang === 'zh'
      ? '可选补充正文（思考切片主要展示上方的浓缩段落）…'
      : 'Optional extended note...';

  updatePreviewAndStats();
}

function updatePreviewAndStats() {
  const pathStat = el('stat-target-paths');
  const wordStat = el('stat-reading-time');
  const commitInput = el<HTMLInputElement>('field-commit-msg');

  if (studioMode === 'profile') {
    if (pathStat) pathStat.textContent = 'src/data/profile.json';
    if (wordStat) {
      wordStat.textContent = `ZH: ${profileData.nowItems.zh.length} 近况 / ${profileData.projects.zh.length} 项目 · EN: ${profileData.nowItems.en.length} / ${profileData.projects.en.length}`;
    }
    if (commitInput && !commitInput.dataset.userEdited) {
      commitInput.value = `chore(profile): update /now (${profileData.nowUpdated || todayStr().slice(0, 7)}) and projects`;
    }
    return;
  }

  const isParallelMode = draft.langScope === 'bilingual' && bilingualEditMode === 'parallel';

  if (isParallelMode) {
    const pZh = el('parallel-preview-zh');
    const pEn = el('parallel-preview-en');
    if (pZh) pZh.innerHTML = renderMarkdownPreview(draft, 'zh');
    if (pEn) pEn.innerHTML = renderMarkdownPreview(draft, 'en');
    const zhLen = (draft.zh.body || draft.zh.description).length;
    const enLen = (draft.en.body || draft.en.description).length;
    const zhMini = el('stat-zh-mini');
    const enMini = el('stat-en-mini');
    if (zhMini) zhMini.textContent = `${zhLen} 字 · ${estimateReadingMinutes(draft.zh.body || draft.zh.description)}m`;
    if (enMini) enMini.textContent = `${enLen} chars · ${estimateReadingMinutes(draft.en.body || draft.en.description)}m`;
    if (wordStat) {
      wordStat.textContent = `中英并行 · ZH ${zhLen} 字 ∥ EN ${enLen} 字符`;
    }
  } else {
    const previewEl = el('manuscript-preview-content');
    if (previewEl) {
      previewEl.innerHTML = renderMarkdownPreview(draft);
    }
    const loc = draft[draft.activeLang];
    const mins = estimateReadingMinutes(loc.body || loc.description);
    if (wordStat) {
      wordStat.textContent = `${draft.activeLang.toUpperCase()} · 预计 ${mins} 分钟阅读 · ${(loc.body || loc.description).length} 字符`;
    }
  }

  const files = getCurrentPendingFiles();
  if (pathStat) pathStat.textContent = files.map((f) => f.path).join(' + ');

  const slugPreview =
    draft.slug.trim() ||
    slugifyTitle(draft.en.title || draft.zh.title, draft.kind === 'writing' ? 'essay' : 'signal');
  if (commitInput && !commitInput.dataset.userEdited) {
    commitInput.value = `feat(${draft.kind}): publish ${slugPreview}`;
  }
}

function setMobileTab(tab: 'library' | 'write' | 'preview' | 'pipeline') {
  const ws = el('studio-workspace');
  if (ws) ws.setAttribute('data-mobile-tab', tab);
  document.querySelectorAll<HTMLButtonElement>('[data-mob-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mobTab === tab);
  });
}

function insertAtCursor(snippet: string) {
  const isParallelMode = draft.langScope === 'bilingual' && bilingualEditMode === 'parallel';
  const targetLang: Lang = isParallelMode ? lastFocusedParallelLang : draft.activeLang;
  const ta = el<HTMLTextAreaElement>(
    isParallelMode ? (targetLang === 'zh' ? 'p-zh-body' : 'p-en-body') : 'field-body'
  );
  if (!ta) return;
  const start = ta.selectionStart || 0;
  const end = ta.selectionEnd || 0;
  const val = ta.value;
  ta.value = val.slice(0, start) + snippet + val.slice(end);
  draft[targetLang].body = ta.value;
  ta.focus();
  ta.selectionStart = ta.selectionEnd = start + snippet.length;
  saveDraftToStorage();
  updatePreviewAndStats();
}

// Pipeline Polling & Stepper Rendering
function setStageState(stageId: string, state: 'idle' | 'running' | 'done' | 'failed', statusText: string) {
  const row = el(stageId);
  if (!row) return;
  row.className = `pipe-stage ${state === 'idle' ? '' : state}`;
  const st = row.querySelector('.pipe-stage-status');
  if (st) st.textContent = statusText;
}

async function fetchPipelineStatus() {
  try {
    let runs: any[] = [];
    let activeJobs: any[] = [];
    let openPrs: any[] = [];

    if (engineMode === 'local') {
      const res = await fetch(`${localApiPrefix}/pipeline`);
      const data = await res.json();
      if (data.ok) {
        runs = data.runs || [];
        activeJobs = data.activeJobs || [];
        openPrs = data.openPrs || [];
      }
    } else {
      const runsData = await ghApiFetch(`/repos/${REPO}/actions/runs?per_page=6`);
      runs = (runsData.workflow_runs || []).map((r: any) => ({
        databaseId: r.id,
        workflowName: r.name,
        displayTitle: r.display_title,
        headBranch: r.head_branch,
        headSha: r.head_sha,
        status: r.status,
        conclusion: r.conclusion,
        event: r.event,
        createdAt: r.created_at,
        url: r.html_url,
      }));
      if (runs.length > 0) {
        const jobsData = await ghApiFetch(`/repos/${REPO}/actions/runs/${runs[0].databaseId}/jobs`);
        activeJobs = jobsData.jobs || [];
      }
      const prsData = await ghApiFetch(`/repos/${REPO}/pulls?state=open&per_page=10`);
      openPrs = (prsData || []).map((p: any) => ({
        number: p.number,
        title: p.title,
        headRefName: p.head.ref,
        url: p.html_url,
        createdAt: p.created_at,
      }));
    }

    renderPipelineData(runs, activeJobs, openPrs);
  } catch {}
}

function renderPipelineData(runs: any[], activeJobs: any[], openPrs: any[]) {
  const latest = runs[0];
  if (latest) {
    const shaShort = String(latest.headSha || lastCommitSha || '').slice(0, 7);
    setStageState('stage-commit', 'done', shaShort ? `${latest.headBranch} @ ${shaShort}` : latest.headBranch);

    const buildJob = activeJobs.find((j: any) => String(j.name).toLowerCase().includes('build'));
    const deployJob = activeJobs.find((j: any) => String(j.name).toLowerCase().includes('deploy'));

    if (!buildJob) {
      const st = latest.status === 'completed' ? (latest.conclusion === 'success' ? 'done' : 'failed') : 'running';
      setStageState('stage-build', st, latest.status);
    } else if (buildJob.status !== 'completed') {
      setStageState('stage-build', 'running', '构建中...');
    } else if (buildJob.conclusion === 'success') {
      setStageState('stage-build', 'done', '✓ 通过');
    } else {
      setStageState('stage-build', 'failed', buildJob.conclusion || '失败');
    }

    if (latest.event === 'pull_request' || latest.headBranch !== 'main') {
      setStageState('stage-deploy', 'idle', 'PR 分支仅校验构建');
      setStageState('stage-live', 'idle', '合并 PR 后上线');
    } else if (!deployJob) {
      if (latest.status === 'completed' && latest.conclusion === 'success') {
        setStageState('stage-deploy', 'done', '✓ 已分发');
        setStageState('stage-live', 'done', '✓ 线上已更新');
      } else {
        setStageState('stage-deploy', latest.status === 'completed' ? 'failed' : 'running', '等待构建...');
        setStageState('stage-live', 'idle', '等待部署...');
      }
    } else if (deployJob.status !== 'completed') {
      setStageState('stage-deploy', 'running', '正在发布 Pages...');
      setStageState('stage-live', 'running', '即将就绪...');
    } else if (deployJob.conclusion === 'success') {
      setStageState('stage-deploy', 'done', '✓ 已发布');
      setStageState('stage-live', 'done', '✓ 已上线');
      if (lastPublishedUrl) {
        showFeedback(
          'ok',
          `🎉 部署已完成！<a href="${lastPublishedUrl}" target="_blank" rel="noreferrer" style="font-weight:700; text-decoration:underline; margin-left:6px;">点击查看线上页面 ↗</a>`
        );
        lastPublishedUrl = '';
      }
    } else {
      setStageState('stage-deploy', 'failed', deployJob.conclusion || '失败');
      setStageState('stage-live', 'failed', '未更新');
    }

    // Stop fast polling once latest run finishes
    if (latest.status === 'completed' && pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  // Open PRs section
  const prContainer = el('studio-open-prs');
  if (prContainer) {
    if (openPrs.length === 0) {
      prContainer.innerHTML = `<div style="font-size: 0.78rem; color: var(--ink-muted); margin-top: 6px;">当前无待审阅草稿 PR</div>`;
    } else {
      prContainer.innerHTML = openPrs
        .map(
          (pr) => `
          <div class="pr-card-mini">
            <div class="pr-card-head">
              <span>#${pr.number} · ${escapeHtml(pr.headRefName)}</span>
              <a href="${pr.url}" target="_blank" rel="noreferrer" style="text-decoration:underline;">查看 Diff ↗</a>
            </div>
            <div class="pr-card-title">${escapeHtml(pr.title)}</div>
            <div style="display:flex; justify-content:flex-end; margin-top:4px;">
              <button type="button" class="merge-pr-btn" data-merge-pr="${pr.number}">合并 PR 并部署上线</button>
            </div>
          </div>
        `
        )
        .join('');

      prContainer.querySelectorAll<HTMLButtonElement>('[data-merge-pr]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const num = Number(btn.dataset.mergePr);
          btn.disabled = true;
          btn.textContent = '正在合并...';
          try {
            if (engineMode === 'local') {
              const res = await fetch(`${localApiPrefix}/merge-pr`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ number: num }),
              });
              const d = await res.json();
              if (!d.ok) throw new Error(d.error || '合并失败');
            } else {
              if (!ghToken) {
                openTokenModal();
                throw new Error('请先绑定 GitHub Token');
              }
              await ghApiFetch(`/repos/${REPO}/pulls/${num}/merge`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ merge_method: 'squash' }),
              });
            }
            showFeedback('ok', `PR #${num} 已合并至 main，正在追踪自动部署流水线…`);
            startFastPolling();
          } catch (err: any) {
            showFeedback('err', err.message || String(err));
            btn.disabled = false;
            btn.textContent = '合并 PR 并部署上线';
          }
        });
      });
    }
  }

  // Recent runs list
  const runsContainer = el('studio-recent-runs');
  if (runsContainer) {
    runsContainer.innerHTML = runs
      .slice(0, 4)
      .map((r) => {
        const badge =
          r.status !== 'completed'
            ? '● 运行中'
            : r.conclusion === 'success'
              ? '✓ 成功'
              : `✕ ${r.conclusion || '失败'}`;
        return `
          <a href="${r.url}" target="_blank" rel="noreferrer" class="run-row-mini">
            <div class="run-row-head">
              <span>${escapeHtml(r.headBranch)} · ${escapeHtml(r.event)}</span>
              <span>${badge}</span>
            </div>
            <div class="run-row-title">${escapeHtml(r.displayTitle || r.workflowName)}</div>
          </a>
        `;
      })
      .join('');
  }
}

function startFastPolling() {
  fetchPipelineStatus();
  if (pollTimer !== null) window.clearInterval(pollTimer);
  pollTimer = window.setInterval(fetchPipelineStatus, 3500);
}

// Token Modal
function openTokenModal() {
  const modal = el('studio-token-modal');
  const input = el<HTMLInputElement>('studio-token-input');
  if (modal) modal.classList.add('open');
  if (input) input.value = ghToken;
}

function closeTokenModal() {
  const modal = el('studio-token-modal');
  if (modal) modal.classList.remove('open');
}

// Publish Handler (supports writing, notes, and profile.json)
async function handlePublish() {
  const btn = el<HTMLButtonElement>('btn-publish-submit');
  const shortStamp = new Date().toISOString().slice(5, 16).replace(/[:T]/g, '-');

  let files: { path: string; content: string }[] = [];
  let commitMsg = '';
  let branchName = '';
  let primaryTitle = '';
  let prBody = '';
  let targetRoute = `${seed.liveSiteUrl}/zh`;

  if (studioMode === 'profile') {
    files = getCurrentPendingFiles();
    commitMsg =
      el<HTMLInputElement>('field-commit-msg').value.trim() ||
      `chore(profile): update /now (${profileData.nowUpdated || todayStr().slice(0, 7)}) and projects`;
    branchName = `draft/profile-${shortStamp}`;
    primaryTitle = `Update /now & Projects (${profileData.nowUpdated || todayStr().slice(0, 7)})`;
    prBody = `## 🪪 Profile & /now Update from 2° Studio\n\n- **File**: \`src/data/profile.json\``;
    targetRoute = `${seed.liveSiteUrl}/zh/about`;
  } else {
    const langs: Lang[] =
      draft.langScope === 'bilingual' ? ['zh', 'en'] : [draft.langScope];

    for (const l of langs) {
      if (!draft[l].title.trim()) {
        showFeedback('err', `请填写 ${l.toUpperCase()} 标题后再提交`);
        draft.activeLang = l;
        syncFormFromDraft();
        return;
      }
      if (draft.kind === 'notes' && !draft[l].description.trim() && !draft[l].body.trim()) {
        showFeedback('err', `请填写 ${l.toUpperCase()} 思考切片内容`);
        draft.activeLang = l;
        syncFormFromDraft();
        return;
      }
    }

    const slug =
      draft.slug.trim() ||
      slugifyTitle(draft.en.title || draft.zh.title, draft.kind === 'writing' ? 'essay' : 'signal');
    draft.slug = slug;
    if (!draft.translationKey.trim()) draft.translationKey = slug;
    syncFormFromDraft();

    files = getCurrentPendingFiles();
    commitMsg =
      el<HTMLInputElement>('field-commit-msg').value.trim() ||
      `feat(${draft.kind}): publish ${slug}`;
    branchName = `draft/${slug}-${shortStamp}`;
    primaryTitle = draft.zh.title || draft.en.title || slug;
    prBody = [
      `## 📝 Editorial Draft from 2° Studio`,
      '',
      `- **Type**: \`${draft.kind}\` (\`${draft.langScope}\`)`,
      `- **Pillar**: \`${draft.pillar}\``,
      `- **Files**: ${files.map((f) => `\`${f.path}\``).join(', ')}`,
    ].join('\n');

    const viewLang = langs[0];
    targetRoute =
      draft.kind === 'writing'
        ? `${seed.liveSiteUrl}/${viewLang}/writing/${slug}`
        : `${seed.liveSiteUrl}/${viewLang}/notes`;
  }

  btn.disabled = true;
  const prevText = btn.textContent || '';
  btn.textContent =
    engineMode === 'local'
      ? '正在校验 Astro 构建并推送 Git...'
      : '正在通过 GitHub API 提交...';
  showFeedback('info', '正在执行提交前校验并推送至远端仓库，请稍候…');

  try {
    let result: any;
    if (engineMode === 'local') {
      const res = await fetch(`${localApiPrefix}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategy: publishStrategy,
          commitMessage: commitMsg,
          prTitle: primaryTitle,
          prBody,
          branchName,
          files,
          assets: studioMode === 'profile' ? [] : stagedAssets.map((a) => ({ path: a.path, base64: a.base64 })),
        }),
      });
      result = await res.json();
      if (!result.ok) throw new Error(result.error || '本地发布失败');
    } else {
      result = await publishViaGitHubApi({
        strategy: publishStrategy,
        commitMessage: commitMsg,
        prTitle: primaryTitle,
        prBody,
        branchName,
        files,
        assets: studioMode === 'profile' ? [] : stagedAssets,
      });
    }

    stagedAssets = [];
    lastCommitSha = result.commitSha || '';

    if (result.unchanged) {
      showFeedback('info', result.message || '内容无变化');
    } else if (publishStrategy === 'pr') {
      showFeedback(
        'ok',
        `🌿 草稿分支已推送并创建 PR！<a href="${result.prUrl}" target="_blank" rel="noreferrer" style="font-weight:700; text-decoration:underline; margin-left:6px;">打开 PR 审阅 ↗</a>`
      );
      startFastPolling();
    } else {
      lastPublishedUrl = targetRoute;
      setStageState('stage-commit', 'done', `main @ ${lastCommitSha}`);
      setStageState('stage-build', 'running', '已触发 GitHub Actions...');
      showFeedback(
        'ok',
        `⚡ 已推送到 main（${lastCommitSha}）！正在实时追踪 GitHub Pages 构建与上线进度…`
      );
      window.setTimeout(startFastPolling, 2200);
    }

    // Refresh library
    if (engineMode === 'local') {
      fetch(`${localApiPrefix}/library`)
        .then((r) => r.json())
        .then((d) => {
          if (d.ok) {
            libraryItems = d.items;
            if (d.profile) profileData = d.profile;
            renderLibraryList();
          }
        })
        .catch(() => {});
    } else {
      refreshRemoteLibraryFromGitHub();
    }
  } catch (err: any) {
    showFeedback('err', `提交失败：${escapeHtml(err.message || String(err))}`);
  } finally {
    btn.disabled = false;
    btn.textContent = prevText;
  }
}

async function handleDeleteCurrent() {
  if (selectedExistingPaths.length === 0) return;
  const confirmText = `确定要归档删除以下 ${selectedExistingPaths.length} 个文件吗？\n\n${selectedExistingPaths.join('\n')}\n\n（当前提交策略：${publishStrategy === 'direct' ? '直推 main' : '发起 PR 审阅'}）`;
  if (!window.confirm(confirmText)) return;

  const btn = el<HTMLButtonElement>('btn-delete-current');
  if (btn) btn.disabled = true;
  showFeedback('info', '正在执行安全归档删除并校验构建…');

  try {
    const commitMsg = `chore(content): archive ${selectedExistingPaths[0]}`;
    let result: any;
    if (engineMode === 'local') {
      const res = await fetch(`${localApiPrefix}/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paths: selectedExistingPaths,
          strategy: publishStrategy,
          commitMessage: commitMsg,
        }),
      });
      result = await res.json();
      if (!result.ok) throw new Error(result.error || '删除失败');
    } else {
      result = await deleteViaGitHubApi({
        paths: selectedExistingPaths,
        strategy: publishStrategy,
        commitMessage: commitMsg,
      });
    }

    selectedExistingPaths = [];
    selectedLibraryGroupKey = '';
    draft = createFreshDraft('writing', 'zh');
    syncFormFromDraft();

    if (publishStrategy === 'pr') {
      showFeedback('ok', `🌿 已创建归档删除 PR：<a href="${result.prUrl}" target="_blank" rel="noreferrer" style="text-decoration:underline;font-weight:700;">查看 PR ↗</a>`);
    } else {
      showFeedback('ok', `✓ 已从 main 归档删除（${result.commitSha}），正在触发重新构建…`);
    }
    startFastPolling();

    if (engineMode === 'local') {
      fetch(`${localApiPrefix}/library`)
        .then((r) => r.json())
        .then((d) => {
          if (d.ok) {
            libraryItems = d.items;
            renderLibraryList();
          }
        })
        .catch(() => {});
    } else {
      refreshRemoteLibraryFromGitHub();
    }
  } catch (err: any) {
    showFeedback('err', `删除失败：${escapeHtml(err.message || String(err))}`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// Initialize Studio
async function initStudio() {
  // Probe local full-stack engine
  for (const prefix of [`${BASE_PATH}/__studio/api`, '/__studio/api']) {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 1600);
      const res = await fetch(`${prefix}/status`, { signal: ctrl.signal });
      window.clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.mode === 'local') {
          engineMode = 'local';
          localApiPrefix = prefix;
          break;
        }
      }
    } catch {}
  }

  if (engineMode === 'local') {
    const preflightBtn = el('btn-local-preflight');
    if (preflightBtn) preflightBtn.style.display = 'block';
    try {
      const libRes = await fetch(`${localApiPrefix}/library`);
      const libData = await libRes.json();
      if (libData.ok) {
        libraryItems = libData.items || libraryItems;
        availableImages = libData.images || availableImages;
        if (libData.profile) profileData = libData.profile;
      }
    } catch {}
  } else if (ghToken) {
    ghApiFetch('/user')
      .then((u) => {
        ghUser = u.login || '';
        updateEngineBadge();
      })
      .catch(() => {});
    refreshRemoteLibraryFromGitHub();
  }

  updateEngineBadge();
  renderLibraryList();
  syncFormFromDraft();
  fetchPipelineStatus();

  // Event Listeners — Top & Library
  el('btn-engine-config')?.addEventListener('click', openTokenModal);
  el('btn-close-modal')?.addEventListener('click', closeTokenModal);
  el('btn-save-token')?.addEventListener('click', async () => {
    const val = el<HTMLInputElement>('studio-token-input').value.trim();
    ghToken = val;
    if (val) {
      localStorage.setItem(STORAGE_TOKEN_KEY, val);
      try {
        const u = await ghApiFetch('/user');
        ghUser = u.login || '';
        showFeedback('ok', `已连接 GitHub 账号 @${ghUser}`);
        refreshRemoteLibraryFromGitHub();
      } catch (err: any) {
        showFeedback('err', `Token 验证失败：${escapeHtml(err.message)}`);
      }
    } else {
      localStorage.removeItem(STORAGE_TOKEN_KEY);
      ghUser = '';
    }
    updateEngineBadge();
    closeTokenModal();
  });

  el('btn-new-essay')?.addEventListener('click', () => {
    selectedLibraryGroupKey = '';
    selectedExistingPaths = [];
    studioMode = 'writing';
    draft = createFreshDraft('writing', 'bilingual');
    el<HTMLInputElement>('field-commit-msg').dataset.userEdited = '';
    syncFormFromDraft();
    saveDraftToStorage();
    renderLibraryList();
    setMobileTab('write');
  });

  el('btn-new-signal')?.addEventListener('click', () => {
    selectedLibraryGroupKey = '';
    selectedExistingPaths = [];
    studioMode = 'notes';
    draft = createFreshDraft('notes', 'zh');
    el<HTMLInputElement>('field-commit-msg').dataset.userEdited = '';
    syncFormFromDraft();
    saveDraftToStorage();
    renderLibraryList();
    setMobileTab('write');
  });

  el('studio-library-search')?.addEventListener('input', renderLibraryList);
  document.querySelectorAll<HTMLButtonElement>('[data-lib-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      libFilter = (btn.dataset.libFilter as any) || 'all';
      document.querySelectorAll<HTMLButtonElement>('[data-lib-filter]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderLibraryList();
    });
  });

  // Kind (writing / notes / profile), Language Scope, View Mode
  document.querySelectorAll<HTMLButtonElement>('[data-kind-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.dataset.kindBtn as StudioMode) || 'writing';
      studioMode = next;
      if (next === 'writing' || next === 'notes') {
        draft.kind = next;
        saveDraftToStorage();
      }
      el<HTMLInputElement>('field-commit-msg').dataset.userEdited = '';
      syncFormFromDraft();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-scope-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.langScope = (btn.dataset.scopeBtn as LangScope) || 'zh';
      if (draft.langScope === 'bilingual') {
        bilingualEditMode = 'parallel';
      }
      syncFormFromDraft();
      saveDraftToStorage();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-edit-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.editLang as 'parallel' | 'zh' | 'en';
      bilingualEditMode = mode || 'parallel';
      if (mode === 'zh' || mode === 'en') {
        draft.activeLang = mode;
      }
      syncFormFromDraft();
      saveDraftToStorage();
    });
  });

  // Parallel ZH || EN Input Bindings
  const bindParallelInput = (id: string, langKey: Lang, field: keyof DraftLocaleFields) => {
    const node = el<HTMLInputElement | HTMLTextAreaElement>(id);
    if (!node) return;
    node.addEventListener('focus', () => {
      lastFocusedParallelLang = langKey;
      draft.activeLang = langKey;
    });
    node.addEventListener('input', () => {
      draft[langKey][field] = node.value;
      saveDraftToStorage();
      updatePreviewAndStats();
    });
    if (field === 'body') {
      node.addEventListener('keydown', (e) => {
        if ((e as KeyboardEvent).key === 'Tab') {
          e.preventDefault();
          lastFocusedParallelLang = langKey;
          insertAtCursor('  ');
        }
      });
    }
  };
  bindParallelInput('p-zh-title', 'zh', 'title');
  bindParallelInput('p-zh-desc', 'zh', 'description');
  bindParallelInput('p-zh-tags', 'zh', 'tagsText');
  bindParallelInput('p-zh-body', 'zh', 'body');
  bindParallelInput('p-en-title', 'en', 'title');
  bindParallelInput('p-en-desc', 'en', 'description');
  bindParallelInput('p-en-tags', 'en', 'tagsText');
  bindParallelInput('p-en-body', 'en', 'body');

  document.querySelectorAll<HTMLButtonElement>('[data-view-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editorViewMode = (btn.dataset.viewBtn as any) || 'write';
      syncFormFromDraft();
    });
  });

  // Form Field Bindings
  el<HTMLInputElement>('field-title')?.addEventListener('input', (e) => {
    draft[draft.activeLang].title = (e.target as HTMLInputElement).value;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el<HTMLInputElement>('field-description')?.addEventListener('input', (e) => {
    draft[draft.activeLang].description = (e.target as HTMLInputElement).value;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el<HTMLInputElement>('field-slug')?.addEventListener('input', (e) => {
    const v = (e.target as HTMLInputElement).value.replace(/[^a-zA-Z0-9-_]/g, '-').toLowerCase();
    draft.slug = v;
    draft.translationKey = v;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el('btn-auto-slug')?.addEventListener('click', () => {
    const generated = slugifyTitle(
      draft.en.title || draft.zh.title,
      draft.kind === 'writing' ? 'essay' : 'signal'
    );
    draft.slug = generated;
    draft.translationKey = generated;
    syncFormFromDraft();
    saveDraftToStorage();
  });

  el<HTMLSelectElement>('field-pillar')?.addEventListener('change', (e) => {
    draft.pillar = (e.target as HTMLSelectElement).value as Pillar;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el<HTMLSelectElement>('field-status')?.addEventListener('change', (e) => {
    draft.status = (e.target as HTMLSelectElement).value as PostStatus;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el<HTMLInputElement>('field-date')?.addEventListener('change', (e) => {
    draft.publishedAt = (e.target as HTMLInputElement).value;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el<HTMLInputElement>('field-tags')?.addEventListener('input', (e) => {
    draft[draft.activeLang].tagsText = (e.target as HTMLInputElement).value;
    saveDraftToStorage();
  });

  el<HTMLInputElement>('field-cover')?.addEventListener('input', (e) => {
    draft.coverImage = (e.target as HTMLInputElement).value;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el<HTMLSelectElement>('field-cover-preset')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLSelectElement).value;
    if (val) {
      draft.coverImage = val;
      el<HTMLInputElement>('field-cover').value = val;
      saveDraftToStorage();
      updatePreviewAndStats();
    }
  });

  el<HTMLInputElement>('field-featured')?.addEventListener('change', (e) => {
    draft.featured = (e.target as HTMLInputElement).checked;
    saveDraftToStorage();
  });

  el<HTMLTextAreaElement>('field-body')?.addEventListener('input', (e) => {
    draft[draft.activeLang].body = (e.target as HTMLTextAreaElement).value;
    saveDraftToStorage();
    updatePreviewAndStats();
  });

  el<HTMLInputElement>('field-commit-msg')?.addEventListener('input', (e) => {
    (e.target as HTMLInputElement).dataset.userEdited = '1';
  });

  // Image Upload
  el('btn-upload-image')?.addEventListener('click', () => {
    el<HTMLInputElement>('studio-file-upload')?.click();
  });

  el<HTMLInputElement>('studio-file-upload')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const safeName = `${todayStr()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
    const repoPath = `public/images/${safeName}`;
    const publicRef = `/images/${safeName}`;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      stagedAssets.push({ path: repoPath, base64, previewUrl: dataUrl });
      if (!draft.coverImage) {
        draft.coverImage = publicRef;
        el<HTMLInputElement>('field-cover').value = publicRef;
      } else {
        insertAtCursor(`\n![${file.name.replace(/\.[^.]+$/, '')}](${publicRef})\n`);
      }
      saveDraftToStorage();
      updatePreviewAndStats();
      showFeedback('info', `已暂存配图 ${publicRef}，将在提交时一并写入仓库`);
    };
    reader.readAsDataURL(file);
  });

  // Markdown / MDX Formatting Toolbar
  document.querySelectorAll<HTMLButtonElement>('[data-md-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.mdInsert;
      if (kind === 'h2') insertAtCursor('\n## 小节标题\n\n');
      else if (kind === 'bold') insertAtCursor('**重点强调**');
      else if (kind === 'quote') insertAtCursor('\n> 在这里写下值得反复咀嚼的引语或核心论断。\n\n');
      else if (kind === 'code') insertAtCursor('\n```ts\n// 示例代码\n```\n\n');
      else if (kind === 'table')
        insertAtCursor(
          '\n| 维度 | 一阶技术表现 | 二阶人文涟漪 |\n| :--- | :--- | :--- |\n| 案例 A | 效率提升 | 认知迁移 |\n\n'
        );
      else if (kind === 'callout')
        insertAtCursor(
          '\n<Callout label="SECOND-ORDER NOTE · 二阶批注">\n在这里补充延伸洞察或设计启示。\n</Callout>\n\n'
        );
      else if (kind === 'explorer')
        insertAtCursor(`\n<SecondOrderExplorer lang="${draft.activeLang}" />\n\n`);
    });
  });

  // Strategy Radio Cards
  document.querySelectorAll<HTMLElement>('[data-strategy-card]').forEach((card) => {
    card.addEventListener('click', () => {
      publishStrategy = (card.dataset.strategyCard as PublishStrategy) || 'direct';
      document.querySelectorAll<HTMLElement>('[data-strategy-card]').forEach((c) => {
        c.classList.toggle('selected', c === card);
        const r = c.querySelector<HTMLInputElement>('input[type="radio"]');
        if (r) r.checked = c === card;
      });
      const submitBtn = el('btn-publish-submit');
      if (submitBtn) {
        submitBtn.textContent =
          publishStrategy === 'direct'
            ? '⚡ 提交并推送至 main 上线'
            : '🌿 创建分支并发起 PR 审阅';
      }
    });
  });

  // Local Pre-flight Astro Build Check
  el('btn-local-preflight')?.addEventListener('click', async () => {
    const btn = el<HTMLButtonElement>('btn-local-preflight');
    const files = getCurrentPendingFiles();
    btn.disabled = true;
    btn.textContent = '正在执行 Astro 构建预检...';
    try {
      const res = await fetch(`${localApiPrefix}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files, runBuildCheck: true }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error || '构建预检未通过');
      showFeedback('ok', '✓ Astro 全站静态构建预检通过，Frontmatter / JSON / MDX 语法完全合法！');
    } catch (err: any) {
      showFeedback('err', `预检未通过：${escapeHtml(err.message)}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '运行本地 Astro 构建预检 (Dry Run)';
    }
  });

  // Profile (/now & Projects) Controls
  document.querySelectorAll<HTMLButtonElement>('[data-profile-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      profileLang = (btn.dataset.profileLang as Lang) || 'zh';
      renderProfileEditor();
    });
  });

  el<HTMLInputElement>('profile-now-updated')?.addEventListener('input', (e) => {
    profileData.nowUpdated = (e.target as HTMLInputElement).value.trim();
    saveProfileToStorage();
    updatePreviewAndStats();
  });

  el('btn-add-now-item')?.addEventListener('click', () => {
    profileData.nowItems[profileLang].push({ label: '', detail: '' });
    saveProfileToStorage();
    renderProfileEditor();
    updatePreviewAndStats();
  });

  el('btn-add-project-item')?.addEventListener('click', () => {
    profileData.projects[profileLang].push({
      title: '',
      period: `${new Date().getFullYear()} · Project`,
      summary: '',
      tags: ['AI'],
      href: 'https://github.com/pzhang15',
    });
    saveProfileToStorage();
    renderProfileEditor();
    updatePreviewAndStats();
  });

  // Pre-commit Source Inspection & Archive Delete
  el('btn-preview-source')?.addEventListener('click', openSourcePreviewModal);
  el('btn-close-source-modal')?.addEventListener('click', () => {
    el('studio-source-modal')?.classList.remove('open');
  });
  el('btn-delete-current')?.addEventListener('click', handleDeleteCurrent);

  el('btn-publish-submit')?.addEventListener('click', handlePublish);
  el('btn-refresh-pipeline')?.addEventListener('click', () => {
    fetchPipelineStatus();
  });

  // Mobile Bottom Nav
  document.querySelectorAll<HTMLButtonElement>('[data-mob-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMobileTab((btn.dataset.mobTab as any) || 'write');
    });
  });

  // Keyboard Shortcuts: Cmd/Ctrl+S to snapshot draft, Tab to indent in editor
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (studioMode === 'profile') saveProfileToStorage();
      else saveDraftToStorage();
      showFeedback('info', '已手动保存当前工作区草稿到本地浏览器缓存。');
    }
  });

  el<HTMLTextAreaElement>('field-body')?.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      insertAtCursor('  ');
    }
  });
}

initStudio();
