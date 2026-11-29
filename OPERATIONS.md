# 网站内容运营与 Cloudflare Pages 部署手册 (Operations Playbook)

## 1. 日常写作与内容更新节奏

- **双层节奏**：每月 1–2 篇深度文章（`src/content/writing/{zh,en}`，核心篇目通过相同 `translationKey` 双语互链并支持中英并行对照阅读）；每周 1–3 条思考切片（`src/content/notes/{zh,en}`）。
- **跨端撰写与提交流水线（2° Editorial Studio）**：
  - **本地全栈模式**：运行 `npm run studio`，免 Token 直连本地 Git + Astro 构建预检，支持中英并行撰写（ZH ∥ EN）、直推 `main` 或发起 PR 审阅。
  - **在线 & 手机端模式**：访问 `/studio/`（手机 Safari / Chrome 可「添加到主屏幕」作为独立 PWA App），首次绑定仅授权本仓库的 GitHub Fine-Grained Token（`Contents: Read & write`、`Pull requests: Read & write`）。
- **每季度名片体检**：直接在 `/studio/` 顶部切换到 **「名片 & `/now`」** 标签即可可视化更新 `src/data/profile.json` 并一键部署。

---

## 2. Cloudflare Pages 生产级部署指南（推荐主站方案，3 分钟完成）

本仓库已内置完整的 Cloudflare Pages 生产级配置：`public/_headers`（HSTS / CSP / 静态资源不可变缓存 / `/studio` 禁止收录）、`public/_redirects`（301 永久重定向）、`src/pages/robots.txt.ts`、`src/pages/404.astro` 与动态域名推导。

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 授权并选择 `pzhang15/second-order-blog` 仓库。
3. 填写构建配置：
   - **Framework preset**: `Astro`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Production branch**: `main`
4. 环境变量（Settings → Environment variables）：
   - **Production**：
     - `NODE_VERSION` = `22`
     - `ASTRO_SITE` = `https://你的域名.com`（若暂未绑独立域名，留空即可，构建会自动读取 `CF_PAGES_URL`）
     - `ASTRO_BASE` = ``（留空，表示根路径部署）
     - （可选）`PUBLIC_CF_BEACON_TOKEN` = 你的 Cloudflare Web Analytics Token（零 Cookie 隐私统计）
   - **Preview**（PR 预览环境）：
     - `NODE_VERSION` = `22`（`ASTRO_SITE` 留空，自动使用每个 PR 专属的 `*.pages.dev` 预览域名）
5. 点击 **Save and Deploy**。此后：
   - 推送 `main` → 自动发布至正式域名；
   - 在 `/studio` 发起 PR → Cloudflare 自动为该 PR 生成可点击的真实预览 URL，审阅无误后一键合并上线。

### 绑定独立域名 & 保护 `/studio` 后台（可选进阶）

- **绑定独立域名**：在 Cloudflare Pages 项目 → **Custom domains** → 输入你的域名（推荐在 Cloudflare Registrar 或 Porkbun 购买），系统自动配置 DNS 与 HTTPS 证书。
- **给 `/studio` 加零信任门禁**：在 Cloudflare Dashboard → **Zero Trust → Access → Applications → Add an application (Self-hosted)**，路径填 `你的域名/studio*`，仅放行你自己的邮箱或 GitHub 账号，即可在边缘层彻底锁住写作台入口。

---

## 3. 自动化维护与质量门禁

- **全站完整性校验**：本地可随时运行 `npm run verify`（CI 流水线已自动集成），一次性校验静态构建、404、`_headers`、`_redirects`、`robots.txt`、`sitemap` 隐私过滤与 `profile.json` 结构。
- **低噪音依赖升级**：已配置 `.github/dependabot.yml`，每月第一个周一打包检查一次 npm 与 GitHub Actions 依赖更新。
