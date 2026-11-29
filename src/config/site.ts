import profile from '../data/profile.json';

export type Lang = 'zh' | 'en';
export type Pillar = 'ai-research' | 'product' | 'second-order';

export const SITE = {
  author: { zh: 'Patrick Zhang', en: 'Patrick Zhang' },
  brandTitle: { zh: 'Patrick Zhang · 二阶札记', en: 'Patrick Zhang · Second-Order Notes' },
  roleLine: {
    zh: 'AI 研究与工程 · 产品思考 · 二阶人文观察',
    en: 'AI Research & Engineering · Product Craft · Second-Order Humanities',
  },
  githubHandle: 'pzhang15',
  social: { github: 'https://github.com/pzhang15' },
  nowUpdated: profile.nowUpdated,
  nowItems: profile.nowItems,
  projects: profile.projects,
} as const;
