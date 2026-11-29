# 网站内容运营手册 (Operations Playbook)

1. **双层节奏**：每月 1–2 篇深度文章（`src/content/writing/{zh,en}`，核心篇目通过相同 `translationKey` 双语互链）；每周 1–3 条思考切片（`src/content/notes/{zh,en}`）。
2. **跨端撰写与提交流水线（2° Editorial Studio）**：
   - **本地全栈模式**：运行 `npm run studio`，无需配置任何 Token 即可在可视化后台撰写、运行 Astro 构建预检、选择「直推 `main` 立即上线」或「创建草稿分支发起 PR 审阅」，并实时追踪 GitHub Actions 部署进度。
   - **在线与手机端模式**：访问 `https://pzhang15.github.io/second-order-blog/studio`（手机 Safari / Chrome 可点击「添加到主屏幕」作为独立 App 使用），首次绑定仅授权本仓库的 GitHub Fine-Grained Token（`Contents` 与 `Pull requests` 读写权限），即可随时随地速记思考切片或发布双语长文。
3. **每季度名片体检**：编辑 `src/config/site.ts` 更新 `/now` 状态与代表项目。
