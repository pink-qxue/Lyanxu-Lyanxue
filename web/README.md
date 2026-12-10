# 网页管理后台（web）

站长与平台管理员的浏览器管理台，Vue 3 + Vite。

- 站长端：应用管理、用户、卡密、商品、内容、站长社区等
- 平台端：概览、站长管理、应用管理、社区管理、卡密、操作日志等

开发与构建：

```bash
npm install
npm run dev        # 本地开发
npm run web:build  # 构建到 web/dist/
```

配套后端为本仓库 `src/`（Node.js + Fastify），移动端为本仓库 `mobile/`（uni-app）。
