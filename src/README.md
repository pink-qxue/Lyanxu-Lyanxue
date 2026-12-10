# 后端服务（src）

服务端源码，Node.js + Fastify + Knex（默认 SQLite，可切 MySQL）。

- `app.js` / `index.js`：服务入口与路由注册
- `routes/`：接口路由，按 `admin/`（站长）、`platform/`（平台）、`api/`（终端）等分组
- `core/`：响应、校验、鉴权等公共模块
- `db.js` / `schema.sql`：数据库访问层与表结构

启动：

```bash
npm install
npm start
```

配套网页管理后台为本仓库 `web/`，移动端为本仓库 `mobile/`（uni-app）。
