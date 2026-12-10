# 澜枢 · 涟雪云

面向移动应用开发者的 App 后端即服务（BaaS）平台。站长注册后创建应用（appid + 密钥），即可为任意 App 接入用户系统、签到、金币、卡密、商城、公告、文档、反馈等能力，并配套浏览器管理后台与移动端管理台。

---

## 目录

- [快速开始](#快速开始)
- [账号与角色](#账号与角色)
- [功能地图](#功能地图)
- [目录结构](#目录结构)
- [数据模型](#数据模型)
- [接口约定](#接口约定)
- [环境变量](#环境变量)
- [部署](#部署)
- [脚本与校验](#脚本与校验)
- [文档](#文档)

---

## 快速开始

环境要求：Node.js 20+、npm。默认使用 SQLite，开箱即跑，不需要安装数据库。

```bash
npm install
cp .env.example .env
npm run initdb
npm run seed
npm run web:build
npm start
```

浏览器打开 <http://127.0.0.1:3000>，使用演示账号 `admin / admin123` 登录。

端口冲突时指定端口：

```bash
PORT=3210 npm start
```

切换到 MySQL：

```bash
mysql -uroot -p -e "CREATE DATABASE lyanxu DEFAULT CHARSET utf8mb4;"
# 修改 .env：DB_CLIENT=mysql，并填写 MYSQL_HOST / USER / PASSWORD / DATABASE
npm run initdb && npm run seed
```

`schema.sql` 使用 MySQL 语法，SQLite 由程序在初始化时做语法降级。

---

## 账号与角色

平台有三类身份，数据各自独立，互不相通：

| 身份 | 数据表 | 登录入口 | 能做什么 |
| --- | --- | --- | --- |
| 站长 | `admin` | 管理后台 / 移动端「我的」 | 管理自己应用的用户、卡密、商品、内容、反馈；绑定 QQ 后显示头像；用平台卡密兑换会员 |
| 平台管理员 | `admin` 表中 `is_platform=1` 的账号，以及 `platform_admins` | 登录后从顶栏进入平台后台 | 管理全站站长、应用、站长社区、操作日志、平台卡密 |
| 终端用户 | `app_users` | App 客户端 `/api/*` | 注册登录、签到、金币、兑换、商城、论坛 |

约定：

- `admin` 账号同时是平台管理员，登录后可在顶栏切换进入平台后台。
- `demo0001` 是平台本体的应用，平台侧数据（站长社区、应用卡密、统计等）挂在它下面。
- 平台后台的「社区管理」指向站长社区（`boss_*` 表）；站长后台的「社区管理」指向应用内论坛（`forum_*` 表）。

---

## 功能地图

**站长后台**（浏览器 `web/`、移动端 `mobile/`）

- 概览：全站指标、今日启动、待处理反馈、社区动态
- 用户管理：终端用户列表、金币、会员、封禁、详情
- 卡密管理：批量生成金币 / 会员卡密、作废、删除、兑换记录
- 商城管理：商品、库存、订单、折扣与会员价
- 内容发布：公告、文档、源码、反馈回复、版本发布与强制更新
- 论坛管理：板块、帖子、回复、精华 / 置顶 / 锁定
- 站长社区：发帖、回复、点赞，支持 QQ 头像与楼中楼展示
- 个人中心：应用管理、QQ 绑定、会员兑换、API 密钥、主题切换

**平台后台**（仅平台管理员）

- 概览：全站指标、趋势、应用排行
- 站长管理：站长列表与状态管理
- 应用管理：全平台应用列表、冻结与删除
- 社区管理：站长社区帖子、回复、板块管理
- 卡密管理：跨应用发卡、平台卡密发放、作废与删除
- 终端用户、操作日志、平台账号管理

**更新检测**（供 App 客户端调用，免令牌）

```
GET|POST /api/app_update?appid=demo0001
→ { "version": "1.2.0", "content": "...", "link": "...", "force": false }
```

---

## 目录结构

```
.
├── README.md                 项目说明
├── SPEC.md                   接口规格书
├── PLAN.md                   实施计划
├── schema.sql                数据库结构（25 张表）
├── package.json              依赖与命令
├── .env.example              环境变量示例
├── vite.config.js            管理端构建配置
├── src/                      服务端
│   ├── index.js              启动入口 + 定时清理任务
│   ├── app.js                Fastify 实例、表单解析器、静态资源
│   ├── config.js             环境配置读取
│   ├── db.js                 Knex 连接与列迁移
│   ├── core/                 公共能力
│   │   ├── response.js       统一响应 ok / fail / closed / banned
│   │   ├── route.js          干净路径注册、query + body 取参
│   │   ├── scope.js          站长 / 终端用户凭据与密钥校验
│   │   ├── token.js          管理端令牌（HMAC）
│   │   ├── validate.js       参数校验
│   │   ├── coin.js           金币增减与流水
│   │   ├── time.js           时间格式、会员时长
│   │   ├── ids.js            ID 与卡密生成
│   │   ├── mail.js           SMTP 与开发模式
│   │   └── passport.js       统一账号对接
│   ├── routes/
│   │   ├── api/              终端用户接口
│   │   ├── admin/            站长端接口
│   │   └── platform/         平台端接口
│   └── scripts/              建表、演示数据、接口测试、平台初始化
├── web/                      浏览器管理后台（Vue 3 + Vite）
│   ├── src/
│   │   ├── views/            页面
│   │   ├── components/       公共组件
│   │   ├── router.js         路由
│   │   ├── api.js            请求封装
│   │   ├── store.js          登录态
│   │   └── pstore.js         平台登录态
│   └── dist/                 构建产物（由 npm run web:build 生成）
├── mobile/                   移动端管理台（uni-app + Vue 3）
│   ├── App.vue               全局样式与主题
│   ├── pages/                22 个页面
│   ├── components/           4 个公共组件
│   ├── utils/                请求、登录态、主题、格式化
│   ├── pages.json            路由与窗口配置
│   └── manifest.json         应用配置
└── scripts/                  开发辅助脚本
    ├── pack.py               服务端打包
    ├── pack-mobile.py        移动端打包
    ├── vue-check.mjs         页面编译校验
    ├── *-test.mjs            接口与场景测试
    └── shot-*.mjs / ui-*.mjs 截图与界面校验
```

---

## 数据模型

共 25 张表，按用途分为五组：

| 分组 | 表 |
| --- | --- |
| 身份与租户 | `admin`、`api_apps`、`app_users`、`platform_admins` |
| 资产与交易 | `app_coins`、`redeem_codes`、`shop_items`、`shop_orders`、`pay_orders` |
| 内容与运营 | `documents`、`feedbacks`、`sources`、`releases`、`notices`、`stats`、`verify_codes` |
| 应用论坛 | `forum_boards`、`forum_posts`、`forum_replies`、`forum_likes` |
| 站长社区 | `boss_boards`、`boss_posts`、`boss_replies`、`boss_likes`、`platform_logs` |

两个关键字段：

- `admin.is_platform`：标记站长账号同时拥有平台管理员权限。
- `redeem_codes.scope`：`app` 是发给终端用户的应用卡密；`platform` 是平台发给站长、只能兑换会员天数的平台卡密。
- `releases.force`：移动端是否强制更新。

以上列由 `db.js` 的 `ensureColumns()` 在服务启动时自动补齐，不需要手工执行 SQL。

---

## 接口约定

| 要求 | 实现 |
| --- | --- |
| 路径无后缀 | 统一 `/api/xxx`、`/admin/api/xxx`、`/platform/api/xxx`，GET / POST 均可 |
| 编码 | `application/x-www-form-urlencoded`，JSON 亦可 |
| `code` 类型 | 字符串：`'1'` 成功、`'-1'` 失败、`'0'` 功能关闭、`'-2'` 封禁 |
| 布尔值 | 字符串 `'true'` / `'false'` |
| 时间 | 秒级整数 |

线上地址：<http://cloud.lyanxu.cn:106>

```bash
curl -X POST http://cloud.lyanxu.cn:106/api/user_api_land \
  -d "backstage=admin&appid=demo0001&user=tester&pass=123456"
# {"code":"1","msg":"登录成功","name":"测试用户","coin":110,...}
```

---

## 环境变量

复制 `.env.example` 为 `.env` 后按需修改。

| 变量 | 说明 |
| --- | --- |
| `PORT` / `HOST` | 监听端口与地址，默认 3000 / 0.0.0.0 |
| `DB_CLIENT` | `sqlite`（默认）或 `mysql` |
| `SQLITE_FILE` | SQLite 数据库文件路径 |
| `MYSQL_*` | MySQL 连接参数 |
| `TOKEN_SECRET` | 管理端令牌签名密钥，生产必须改为随机串 |
| `TOKEN_TTL_HOURS` | 令牌有效期，默认 72 小时 |
| `SMTP_*` | 全局邮件配置，留空则验证码打印到控制台 |
| `EPAY_*` | 易支付配置，`EPAY_ENABLE=false` 时使用模拟支付 |

---

## 部署

服务端部署到宝塔面板时：

1. 首次部署导入 `schema.sql` 建表，之后只在版本升级时执行；
2. 上传 `src/`、`web/dist/`、`package.json` 与 `.env`；
3. 更新依赖后重启 Node 服务；
4. Nginx 反向代理到 Node 端口，静态资源由服务直接托管。

升级时覆盖 `src/` 和 `web/dist/` 并重启即可，新增列由 `ensureColumns()` 自动补齐。

**上线前务必修改演示密码** `admin / admin123`，或更换数据库。

---

## 脚本与校验

```bash
npm run test:api                        # 服务端接口验收
node scripts/vue-check.mjs              # 移动端页面编译校验
node scripts/admin-mobile-smoke.mjs     # 站长端冒烟测试
node scripts/platform-test.mjs          # 平台端接口测试
python scripts/pack.py                  # 打服务端包
python scripts/pack-mobile.py           # 打移动端包
```

`scripts/` 下的测试脚本会写入测试数据，请勿直接在生产库上执行。

管理后台带一段工业终端风格开场动画，状态记录在本地 `localStorage['lyx.intro.seen.v1']`，可在「个人中心 → 开场动画」重播。

---

## 文档

- `SPEC.md`：接口逐条规格与业务规则
- `PLAN.md`：阶段划分与验收标准
- `schema.sql`：数据库结构与字段注释
