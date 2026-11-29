# 网站内容运营手册 (Operations Playbook)

1. **双层节奏**：每月 1–2 篇深度文章（`src/content/writing/{zh,en}`，核心篇目通过相同 `translationKey` 双语互链）；每周 1–3 条思考切片（`src/content/notes/{zh,en}`）。
2. **每季度名片体检**：编辑 `src/config/site.ts` 更新 `/now` 状态与代表项目。
3. **部署推荐**：在 Cloudflare Pages 或 Vercel 导入 `pzhang15/second-order-blog`（Build: `npm run build`, Output: `dist`）即可一键上线。
