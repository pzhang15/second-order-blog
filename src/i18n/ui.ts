import type { Lang, Pillar } from '../config/site';

export const UI = {
  zh: {
    nav: { home: '名片首页', writing: '深度写作', notes: '思考切片', projects: '项目研究', about: '关于 & Now' },
    hero: {
      eyebrow: 'PATRICK ZHANG · 个人数字花园与研究札记',
      title: '在一阶技术的浪潮中心，追问产品演进与人的二阶处境。',
      lead: '你好，我是 Patrick Zhang，目前专注于企业级 AI 系统研究与产品实践。这里是我长期维护的中英双语数字名片——记录关于推理模型架构、AI Native 产品范式，以及技术重塑人类认知与协作契约的二阶思考。',
      primaryCta: '阅读精选代表作',
      secondaryCta: '了解我是谁 (/about)',
      figureLeft: 'FIG. 01 — 一阶架构与二阶涟漪',
      figureRight: 'ZH / EN 双语花园',
    },
    pillars: {
      heading: '三大思考支柱',
      viewAll: '浏览全部文章 →',
      items: {
        'ai-research': { code: '01 · AI RESEARCH', label: 'AI 技术研究', dotClass: 'dot-ai', summary: '拆解推理时计算扩展、Agent 记忆系统与数据接地架构，厘清底层模型能力的真实边界。', footer: '论文精读 · 系统拆解 · 实验手记' },
        product: { code: '02 · PRODUCT THINKING', label: '产品思考', dotClass: 'dot-product', summary: '探索超越对话框的交互原语、隐式上下文传递与商业闭环，将概率模型锻造为确定性体验。', footer: '交互范式 · 商业品味 · 0→1 复盘' },
        'second-order': { code: '03 · 2ND-ORDER HUMANITIES', label: '二阶人文思考', dotClass: 'dot-second-order', summary: '技术解决一阶效率问题后，往往在认知结构、组织权力与个体意义上激起更隐秘的二阶涟漪。', footer: '认知演化 · 媒介生态 · 哲学札记' },
      },
    },
    writing: {
      featuredHeading: '长青代表作精选', archiveTitle: '深度写作专栏',
      archiveLead: '以长周期视角撰写的深度文章。核心篇目提供中英双语跨文化重写版本，亦保留部分母语独立随笔。',
      filterAll: '全部主题', searchPlaceholder: '搜索标题、摘要或标签...', readTimeSuffix: '分钟阅读',
      bilingualBadge: '双语互链', readOtherLang: 'Read in English →', emptyResult: '没有找到匹配当前筛选条件的文章。',
      status: { evergreen: '长青定稿', budding: '持续生长', seedling: '初探萌芽' },
    },
    signals: { heading: '近期思考切片 (Signals)', viewAll: '全部切片 →', pageTitle: '思考切片与阅读批注', pageLead: '介于灵感闪现与长文定稿之间的轻量观测站。' },
    now: { heading: '近期关注 (/now)', updatedPrefix: '最近更新于', moreAbout: '完整履历与交流方式 →' },
    projects: { heading: '研究与作品精选', pageTitle: '项目、开源实验与研究手记', pageLead: '把思考付诸代码的实验场。' },
    about: { title: '关于 Patrick Zhang & 近况 (/now)', subtitle: '游走于形式化系统工程、产品美学与人文思辨之间的长期写作者。' },
    footer: { colophon: '以纯手工排版与长青标准构建 · 支持中英双语 RSS 与 /llms.txt', rssLabel: 'RSS 订阅 (中文)' },
  },
  en: {
    nav: { home: 'Overview', writing: 'Essays', notes: 'Signals', projects: 'Work', about: 'About & Now' },
    hero: {
      eyebrow: 'PATRICK ZHANG · DIGITAL GARDEN & RESEARCH MONOGRAPHS',
      title: 'Studying first-order AI systems, product craft, and their second-order human ripples.',
      lead: 'I am Patrick Zhang, working at the intersection of enterprise AI research and product design. This bilingual garden serves as my living personal card—housing essays on reasoning architectures, post-chat software interfaces, and how intelligent machines quietly reshape human agency.',
      primaryCta: 'Read Cornerstone Essays',
      secondaryCta: 'About & /now →',
      figureLeft: 'FIG. 01 — FIRST-ORDER SYSTEMS & SECOND-ORDER RIPPLES',
      figureRight: 'EN / ZH BILINGUAL EDITION',
    },
    pillars: {
      heading: 'Three Intellectual Pillars',
      viewAll: 'Browse all essays →',
      items: {
        'ai-research': { code: '01 · AI RESEARCH', label: 'AI Research', dotClass: 'dot-ai', summary: 'Dissecting test-time compute scaling, episodic agent memory, and grounded enterprise reasoning architectures.', footer: 'Paper Dissections · Systems · Evals' },
        product: { code: '02 · PRODUCT THINKING', label: 'Product Thinking', dotClass: 'dot-product', summary: 'Designing beyond the chatbox: implicit context capture, progressive autonomy, and turning stochastic models into trusted craft.', footer: 'Interaction Primitives · Taste · Strategy' },
        'second-order': { code: '03 · 2ND-ORDER HUMANITIES', label: '2nd-Order Humanities', dotClass: 'dot-second-order', summary: 'First-order tools optimize speed; second-order effects rewrite epistemic habits, institutional trust, and human judgment.', footer: 'Epistemology · Media Ecology · Essays' },
      },
    },
    writing: {
      featuredHeading: 'Selected Cornerstone Essays', archiveTitle: 'Essays & Monographs',
      archiveLead: 'Long-form essays written for multi-year shelf life. Flagship pieces are transcreated across English and Chinese.',
      filterAll: 'All Pillars', searchPlaceholder: 'Filter by title, thesis, or tag...', readTimeSuffix: 'min read',
      bilingualBadge: 'ZH · EN', readOtherLang: '阅读中文版 →', emptyResult: 'No essays match your current filter.',
      status: { evergreen: 'Evergreen', budding: 'Budding', seedling: 'Seedling' },
    },
    signals: { heading: 'Field Signals & Marginalia', viewAll: 'All signals →', pageTitle: 'Signals & Field Notes', pageLead: 'High-signal observations before they crystallize into full essays.' },
    now: { heading: 'What I’m Focused On (/now)', updatedPrefix: 'Last updated', moreAbout: 'Full bio & contact →' },
    projects: { heading: 'Selected Research & Craft', pageTitle: 'Selected Work & Experiments', pageLead: 'Artifacts where systems research meets tactile interface design.' },
    about: { title: 'About Patrick Zhang & /now', subtitle: 'Building AI systems by day; studying product craft and second-order human consequences over the long arc.' },
    footer: { colophon: 'Set in Newsreader & Plus Jakarta Sans · Dual RSS & /llms.txt ready', rssLabel: 'RSS Feed (EN)' },
  },
} as const;

const RAW_BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

export function withBase(path: string): string {
  if (!path || /^(https?:|mailto:|tel:|#)/.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (RAW_BASE && (normalized === RAW_BASE || normalized.startsWith(`${RAW_BASE}/`))) {
    return normalized;
  }
  if (normalized === '/') return RAW_BASE ? `${RAW_BASE}/` : '/';
  return `${RAW_BASE}${normalized}`;
}

export function stripBase(pathname: string): string {
  if (RAW_BASE && (pathname === RAW_BASE || pathname.startsWith(`${RAW_BASE}/`))) {
    return pathname.slice(RAW_BASE.length) || '/';
  }
  return pathname || '/';
}

export function getPillarLabel(lang: Lang, pillar: Pillar): string {
  return UI[lang].pillars.items[pillar].label;
}

export function switchLocalePath(pathname: string, targetLang: Lang): string {
  const route = stripBase(pathname);
  const clean = route === '/' ? '/zh' : route.replace(/\/$/, '');
  if (clean.startsWith('/zh/') || clean === '/zh') return withBase(clean.replace(/^\/zh/, '/' + targetLang) || '/' + targetLang);
  if (clean.startsWith('/en/') || clean === '/en') return withBase(clean.replace(/^\/en/, '/' + targetLang) || '/' + targetLang);
  return withBase('/' + targetLang);
}
