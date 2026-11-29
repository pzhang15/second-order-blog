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
  nowUpdated: '2026-11',
  nowItems: {
    zh: [
      { label: '正在深潜的研究课题', detail: '企业级数据语境下的推理型 Agent（Reasoning Agents）、测试时计算分配与长期记忆检索可靠性。' },
      { label: '正在打磨的产品命题', detail: '超越对话框的「隐式上下文协作界面」——如何让 AI 在不打断人类心流的前提下完成高置信度委托。' },
      { label: '正在阅读与思辨', detail: '伊利亚·普里戈金《从存在到演化》、媒介生态学，以及认知外包对人类直觉品味演化的二阶效应。' },
    ],
    en: [
      { label: 'Active Research Inquiry', detail: 'Reasoning agents grounded in enterprise data systems, adaptive test-time compute, and verifiable memory architectures.' },
      { label: 'Product Craft Focus', detail: 'Post-chat interfaces built around implicit context and progressive autonomy—delegating work without breaking human flow.' },
      { label: 'Reading & Second-Order Inquiry', detail: 'Media ecology, Ilya Prigogine on dissipative systems, and how pervasive cognitive offloading reshapes human judgment.' },
    ],
  },
  projects: {
    zh: [
      { title: 'Arcadia Enterprise', period: '2026 · Enterprise Agent Platform', summary: '面向企业级复杂工作流的自主 Agent 平台架构探索，关注多步规划、权限边界与可审计执行闭环。', tags: ['Autonomous Agents', 'Enterprise AI', 'Architecture'], href: 'https://github.com/pzhang15/Arcadia_Enterprise' },
      { title: 'Mirage Enterprise Runtime', period: '2026 · Unified Agent Runtime', summary: '面向企业场景的统一 Agent 运行时底座，连接底层工具沙箱、状态恢复与可控执行调度。', tags: ['Agent Runtime', 'Systems', 'Infrastructure'], href: 'https://github.com/pzhang15/mirage_enterprise' },
      { title: 'Research Swarm', period: '2026 · Multi-Agent Research', summary: '面向深度课题调研的多智能体协同系统（Swarm System for Research），探索角色分工与证据综合。', tags: ['Multi-Agent', 'Deep Research', 'Synthesis'], href: 'https://github.com/pzhang15/Research_Swarm' },
      { title: 'Second-Order Notes (本站源码)', period: '2026 · Bilingual Digital Garden', summary: '基于 Astro 与纯手工人文排版系统构建的中英双语个人名片与数字花园，支持双语互链与 /llms.txt。', tags: ['Astro', 'Editorial Design', 'Bilingual'], href: 'https://github.com/pzhang15/second-order-blog' },
    ],
    en: [
      { title: 'Arcadia Enterprise', period: '2026 · Enterprise Agent Platform', summary: 'An autonomous agent platform engineered for enterprise workflows—balancing multi-step planning with auditability.', tags: ['Autonomous Agents', 'Enterprise AI', 'Architecture'], href: 'https://github.com/pzhang15/Arcadia_Enterprise' },
      { title: 'Mirage Enterprise Runtime', period: '2026 · Unified Agent Runtime', summary: 'A unified agent execution runtime for enterprise environments, bridging tool sandboxes and deterministic controls.', tags: ['Agent Runtime', 'Systems', 'Infrastructure'], href: 'https://github.com/pzhang15/mirage_enterprise' },
      { title: 'Research Swarm', period: '2026 · Multi-Agent Research', summary: 'A collaborative multi-agent swarm architecture designed for deep open-ended technical research synthesis.', tags: ['Multi-Agent', 'Deep Research', 'Synthesis'], href: 'https://github.com/pzhang15/Research_Swarm' },
      { title: 'Second-Order Notes (This Garden)', period: '2026 · Bilingual Digital Garden', summary: 'Source code for this bilingual personal card and monograph site—crafted with Astro, tactile editorial CSS, and /llms.txt.', tags: ['Astro', 'Editorial Design', 'Bilingual'], href: 'https://github.com/pzhang15/second-order-blog' },
    ],
  },
} as const;
