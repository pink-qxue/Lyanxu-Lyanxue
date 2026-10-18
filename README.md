# 澜枢 · 涟雪云｜Lyanxu Lyanxue

> **涟雪云 SaaS 多用户云后台管理系统** —— 面向移动应用开发者的「App 后端即服务」平台。
> 站长注册后创建应用（appid + 密钥），即可为任意 App 开通用户系统、签到、金币、卡密、商城、公告、文档、反馈等完整后端能力，并配套浏览器管理后台。

## ✨ 特性

- 🔌 **App 后端即服务**：39 个用户侧接口 + 11 个管理域 API，覆盖注册登录、签到、金币、卡密、商城、文档、反馈、统计
- 🖥 **浏览器管理后台**：Vue 3 + Vite，10 个页面（概览 / 用户 / 卡密 / 商城 / 内容发布 / 源码审核 / 反馈 / 我的应用 / 个人中心 / 接口文档）
- ⚡ **统一 Node 风格 API**：`/api/xxx` 干净路径，GET / POST 通吃，表单编码取参，`code` 字符串协议
- 🔐 **安全内建**：bcrypt 密码哈希、HMAC 管理端令牌、卡密 / 库存 / 金币 / 支付四处条件更新防并发、接口级功能开关
- 💾 **双数据库**：生产 MySQL 8，本地 SQLite 开箱即跑（无需装库）
- ✉️ **可选集成**：SMTP 邮件验证码、易支付充值（未配置时自动进入开发模式）
- 🎬 **终末地风格开场动画**：首次 15s / 日常 2.6s，均可跳过

## 🧰 技术栈

- 运行时：Node 20+ / Fastify 5（ESM）
- 数据库：MySQL 8（生产）/ SQLite（本地）
- 管理端：Vue 3 + Vite
- 依赖：bcryptjs、nodemailer、node-cron

---

## 一、五分钟跑起来

```bash
npm install
cp .env.example .env        # 默认 SQLite，无需装数据库
npm run initdb              # 建表（直接执行 schema.sql，15 张表）
npm run seed                # 演示数据：站长 + 应用 + 商品 + 卡密
npm run build               # 构建管理端网页（web/dist）
npm start                   # 本地 http://127.0.0.1:3000
```

打开浏览器 → 用 `admin / admin123` 登录 → 左侧「我的应用」里能看到 `demo0001` 和它的密钥。

> 3000 端口被占用时：`PORT=3210 npm start`。

### 切到 MySQL

```bash
# 1. 建库
mysql -uroot -p -e "CREATE DATABASE lyanxu DEFAULT CHARSET utf8mb4;"
# 2. .env 里改
DB_CLIENT=mysql
MYSQL_HOST=127.0.0.1
MYSQL_USER=root
MYSQL_PASSWORD=你的密码
MYSQL_DATABASE=lyanxu
# 3. 建表 + 演示数据
npm run initdb && npm run seed
```

`schema.sql` 是 MySQL 语法，生产直接导入即可；SQLite 只在本地开发时由程序做语法降级。

---

## 二、目录

```
├── schema.sql              权威库结构（15 张表，含原版字段对照注释）
├── SPEC.md                 实施规格书（39 接口逐条规格）
├── src/
│   ├── index.js            启动 + 定时清理（过期验证码/卡密）
│   ├── app.js              Fastify 实例、表单解析器、静态资源
│   ├── db.js               Knex（mysql2 / better-sqlite3）
│   ├── core/
│   │   ├── response.js     ok() / fail() / closed() / banned()
│   │   ├── scope.js        站长凭据、终端用户凭据、密钥校验
│   │   ├── coin.js         金币增减 + 流水（原子更新）
│   │   ├── time.js         秒级时间、本地时区归日、会员时长
│   │   ├── mail.js         nodemailer（应用级 / 全局 SMTP / 开发模式）
│   │   ├── token.js        管理端令牌（HMAC，无第三方依赖）
│   │   └── route.js        干净路径注册、query+body 合并取参
│   ├── routes/api/         用户侧 39 个接口（6 组）
│   ├── routes/admin/       管理侧 API（10 个域）
│   └── scripts/            init-db / seed / test-api
├── web/                    管理端（Vue 3 + Vite，浏览器网页版）
└── mobile/                 移动端（uni-app + Vue 3，可打包 App / H5 / 小程序）
```

---

## 三、接口约定

| 要求 | 实现 |
| --- | --- |
| 路径无后缀 | 统一 Node 风格 `/api/x`，GET/POST 都收（不再注册旧后缀别名） |
| `application/x-www-form-urlencoded` | 根实例注册解析器（Fastify 默认只认 JSON，会 415） |
| `code` 是字符串 | `'1'` 成功 / `'-1'` 失败 / `'0'` 功能关闭 / `'-2'` 封禁 |

布尔值同为字符串 `'true'`/`'false'`，时间统一秒级整数。

> 线上地址：`http://cloud.lyanxu.cn:106`（管理后台 / 移动端接口同一域名，Nginx 反代到 127.0.0.1:3000）

```bash
curl -X POST http://cloud.lyanxu.cn:106/api/user_api_land \
  -d "backstage=admin&appid=demo0001&user=tester&pass=123456"
# {"code":"1","msg":"登录成功","name":"测试用户","coin":110,...}
```

**移动端**（uni-app，`mobile/`）是**站长管理台**：登录走 `/admin/api/login`（Bearer 令牌），
登录后管理用户 / 卡密 / 商品 / 反馈；终端用户侧的 `/api/*` 仍按老约定（`appid + backstage + user + pass`），留给 App 客户端。
**电脑端**用浏览器打开管理后台（本仓库 `web/` 构建产物由 Node 服务托管）。

---

## 四、验收

```bash
npm run test:api                        # 接口验收（24 项）
node scripts/admin-mobile-smoke.mjs     # 站长移动端冒烟（55 项）
node scripts/vue-check.mjs              # 移动端 .vue 逐个编译
```

覆盖 SPEC §9 的验收标准，23 项：

- 阶段 1：表单解析、干净路径、`code` 类型
- 阶段 2：注册 → 登录 → 签到（金币增加）→ 卡密兑换 → 同一张卡重复使用被拒
- 阶段 4：1 金币商品打 9 折仍收 1 金币、会员折扣 floor、库存 1 件并发只成功一人
- 阶段 5：管理端令牌、用户列表、统计、批量生成卡密

### 开场动画（终末地风格）

Web 后台带一段《明日方舟：终末地》工业终端风格的开场动画（`web/src/components/Intro.vue`）：

- **首次进入**：完整版 15 秒（网格 HUD → 校准环 → 标题揭幕 → 启动日志 → SYSTEM READY 印章 → 扫描线）
- **之后每次进入**：精简版约 2.6 秒（只保留校准环 + 标题）
- **均可跳过**：右下「跳过 SKIP」按钮，或 `Esc` / `空格`
- 状态记录在 `localStorage['lyx.intro.seen.v1']`；「个人中心 → 开场动画 → 重看完整版」可随时重播
- 结束时整屏向上硬切退场，遵循 `prefers-reduced-motion`

---

## 五、业务规则里最容易做错的地方

1. **站长会员 ≠ 终端用户会员**。`api_apps.register_vip_only / app_vip_only` 判断的是站长；终端用户的会员由 VIP 商品或 VIP 卡密产生。
2. **功能关闭返回 `'0'`**，不是 `'-1'`，文案取应用配置字段。
3. **折扣后必须 floor**，有价商品最低 1 金币，否则 1 金币打 9 折变 0 元。
4. **按天统计用本地时区** `YYYY-MM-DD`，不要 `toISOString()`（UTC+8 会整体偏一天）。
5. **并发**：卡密、库存、支付回调、金币四处都用「条件更新 + 影响行数判断」，全项目没有「先 select 再 update」。
6. **密码 bcrypt**，API 密钥 `randomBytes(24)`，卡密字符集去掉 `0O1IL`。

---

## 六、还没配的两件事

| 项 | 现状 | 怎么补 |
| --- | --- | --- |
| SMTP | 未配时进「开发模式」：验证码打印在服务端控制台，接口仍返回成功 | `.env` 填 `SMTP_*`，或在「我的应用 → 发信配置」填站长的邮箱 + 授权码（自动识别 qq/163/126 等） |
| 易支付 | `EPAY_ENABLE=false` 时给模拟支付按钮，点一下直接结算到账 | `.env` 填 `EPAY_GATEWAY/PID/KEY/NOTIFY_URL`，回调 `/pay/notify_url` 已按易支付契约验签 |

---

## 七、刻意不做

三层租户 / 空间隔离、双币种、论坛聊天室私信、角色权限矩阵、动态建表（`{appid}user`）—— 原系统没有这些，统一表 + `app_id` 外键即可。
