# 澜枢涟雪云 · Node 重写版 —— 实施规格书

> 本文档是**完整交付规格**，交给任何开发者或 AI 即可按此实现，无需查看原始 PHP 源码。
>
> 配套文件（同目录）：
> - `schema.sql` —— 权威数据库结构（15 张表，含原版字段对照注释）
>
> 目标：把原「居流后台 PHP + iApp」的功能完整重写为 Node 实现。
> **不保留**任何旧系统的分层设计（无三层租户、无双币种、无空间隔离），只对齐原系统功能。

---

## 一、原系统是什么

一个「**App 后端即服务**」平台：

```
站长注册 → 建 API 应用(appid + 密钥) → 配置各功能开关与金币奖励
        → 把自己的安卓 App 接上来，App 调接口完成 注册/登录/签到/金币/商城/卡密/文档/反馈
        → 站长在管理端看用户、审核源码、发商品、发版本
```

三种角色：

| 角色 | 说明 |
| --- | --- |
| **站长**（admin） | 平台使用者。需会员(VIP)才能用商城等高级功能 |
| **终端用户**（app_user） | 站长 App 的最终用户，用金币消费 |
| **访客** | 只调公开接口（公告/更新） |

---

## 二、技术栈（固定）

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 运行时 | Node.js ≥ 20 | ESM（`"type": "module"`） |
| Web 框架 | Fastify 5 | 必须自己注册 `application/x-www-form-urlencoded` 解析器，见 §3.2 |
| 数据库 | MySQL 8 | `mysql2` + Knex 3 |
| 校验 | Zod | 每个接口显式校验入参 |
| 密码 | bcryptjs | 所有密码 bcrypt 哈希，禁止明文 |
| 邮件 | nodemailer | 支持 SMTP 465/587 |
| 定时任务 | node-cron | 清理过期验证码、过期卡密 |
| 管理端界面 | Vue 3 + Vite | 见 §8 |

目录结构：

```
apps/relay/
├── schema.sql              # 权威结构（已提供）
├── src/
│   ├── index.js            # 启动
│   ├── app.js              # Fastify 实例、插件、错误处理
│   ├── config.js           # 环境变量
│   ├── db.js               # Knex
│   ├── core/
│   │   ├── response.js     # ok() / fail()  (§3.3)
│   │   ├── scope.js        # 解析 backstage + appid (§4)
│   │   ├── coin.js         # 金币增减 + 流水
│   │   ├── vip.js          # 会员时长计算
│   │   └── mail.js         # nodemailer 封装
│   └── routes/
│       ├── api/            # 用户侧 39 个接口 (§5)
│       └── admin/          # 管理侧 (§7)
└── web/                    # 管理端界面 (§8)
```

---

## 三、兼容性硬要求

原 App 已经在线上跑，**这三条不改就完全无法对接**。

### 3.1 路径带 `.php`

每个接口同时注册两条路径：

```
POST /api/user_api_land.php
POST /api/user_api_land        （便于调试）
```

### 3.2 必须接收表单编码

原 App 用 `application/x-www-form-urlencoded` 提交（等价 PHP 的 `$_REQUEST`）。
Fastify 默认只认 JSON，会返回 **415 Unsupported Media Type**。

**必须在根实例上注册**（放在嵌套 `register` 里不生效）：

```js
app.addContentTypeParser(
  'application/x-www-form-urlencoded',
  { parseAs: 'string' },
  (_req, body, done) => {
    const parsed = {}
    for (const [k, v] of new URLSearchParams(body)) parsed[k] = v
    done(null, parsed)
  },
)
```

同时 GET 与 POST 都要接受：

```js
app.route({ method: ['GET', 'POST'], url: '/user_api_land.php', handler })
```

### 3.3 响应格式：`code` 必须是字符串

```js
// 成功
{ code: '1',  msg: '登录成功', name: '张三', coin: 100 }
// 失败
{ code: '-1', msg: '账号或密码不正确' }
// 功能关闭（不是失败，是「被关掉」）
{ code: '0',  msg: '注册功能已关闭' }
// 账号封禁
{ code: '-2', msg: '账号已被封禁', bantime: 1794814396 }
```

**不要**用 `{ ok: true, data: ... }` 信封 —— 原 App 只认 `code`。

布尔值也按原版用字符串：`vip: 'true'` / `'false'`，`ban: 'true'` / `'false'`。
时间戳统一为**秒级整数**（PHP `time()` 风格）。

---

## 四、认证模型

原版没有 token，**每次请求都带凭据**。两套凭据：

### 4.1 站长凭据（`backstage` + `pass`/`password`）

- `backstage`：站长用户名
- `pass` 或 `password`：站长密码
- 少数接口额外要 `key`：该应用的 API 密匙（敏感操作：加减币、删用户、发卡密）

### 4.2 终端用户凭据（`user` + `pass`）

- `user`：终端用户账号（在该 appid 下唯一）
- `pass`：该用户密码

### 4.3 统一解析函数（核心）

```js
// core/scope.js
export async function resolveApp(db, { backstage, user, appid, pass, password, key }) {
  if (!appid) return null
  const app = await db('api_apps').where({ appid }).first()
  if (!app) return null

  // 站长身份：backstage 优先，其次 user
  const bossName = backstage || user
  const bossPass = password || pass
  if (!bossName) return null

  const boss = await db('admin').where({ username: bossName }).first()
  if (!boss) return null
  if (!(await bcrypt.compare(bossPass || '', boss.password_hash))) return null

  // 归属校验：该应用必须属于这个站长
  if (boss.id !== app.admin_id) return null

  return { app, boss }
}
```

**返回值约定**：解析失败一律返回 `{ code: '-1', msg: 'API不存在或账号不匹配' }`，
不区分「应用不存在」与「不是你的应用」——原版会区分并泄露信息，这里统一。

### 4.4 敏感操作额外校验 `key`

```js
if (key !== app.secret) return fail('API密匙错误')
```

`app.secret` 生成：`crypto.randomBytes(24).toString('hex')`。
**不要**学原版用 `strtotime(time)` 当密钥——那是可推算的。

---

## 五、用户侧接口规格（39 个）

通用：`appid` 必填。标注 🔑 的还需要 `key`。

### 5.1 公告 / 更新 / 统计（6 个）

| 接口 | 入参 | 出参 | 规则 |
| --- | --- | --- | --- |
| `notice_obtain` | `user`,`appid` | `code`,`msg`,`content` | 取该应用最新公告；无则 `content:''`，`code:'1'` |
| `update_obtain` | `user`,`appid` | `code`,`msg`,`edition`,`link`,`content` | 取 `is_latest=1` 的版本；无则三字段空串 |
| `statistics_obtain` | `user`,`appid` | `code`,`msg`,`user`,`up`,`monthstart`,`daystart`,`monthlyregistration`,`dayregister`,`sign` | 见 5.1.1 口径 |
| `statistics_add` | `user`,`appid` | `code`,`msg` | 插入一条 `kind='launch'` |
| `statistics_details` | `user`,`appid`,`type` | `code`,`msg`,`list:[{time,data}]` | `type` ∈ `monthstart/daystart/monthlyregistration/dayregister/sign`，按天聚合 |
| `email_send` | `user`,`appid`,`email`,`title`,`content` | `code`,`msg` | 用应用的 `mail_from`/`mail_secret` 发信 |

**5.1.1 统计口径**

| 字段 | 含义 |
| --- | --- |
| `user` | 该应用终端用户总数 |
| `up` | 累计启动次数（`kind='launch'`） |
| `monthstart` | 本月启动 |
| `daystart` | 今日启动 |
| `monthlyregistration` | 本月注册 |
| `dayregister` | 今日注册 |
| `sign` | 今日签到 |

日期按**服务器本地时区**归一（`YYYY-MM-DD`）。**不要用 `toISOString()` 取日期**——
UTC+8 下本地零点会被算成前一天，统计整体偏一天。

### 5.2 用户系统（17 个）

| 接口 | 入参 | 出参 | 关键规则 |
| --- | --- | --- | --- |
| `user_obtain_code` | `user`,`appid`,`email` | `code`,`msg` | 生成 6 位验证码存 `verify_codes`，有效期 10 分钟，发信 |
| `user_api_register` | `backstage`,`appid`,`user`,`pass`,`QQ`,`name`,`email`,`code` | `code`,`msg` | 见 5.2.1 |
| `user_retrieve_email` | `backstage`,`appid`,`email` | `code`,`msg` | 按邮箱找到用户，重置为随机 8 位密码并发信告知 |
| `user_api_land` | `backstage`,`appid`,`user`,`pass` | `code`,`msg`,`name`,`QQ`,`email`,`coin`,`autograph`,`sign`,`time`,`vip`,`viptime` | 见 5.2.2 |
| `user_obtain_list` | `user`,`pass`,`appid` | `code`,`msg`,`list` | 每项：`user`,`name`,`QQ`,`coin`,`autograph`,`join`,`vip`,`viptime`,`ban`,`bantime` |
| `user_modify_pass` | `backstage`,`appid`,`user`,`pass`,`password` | `code`,`msg` | 校验原密码后改新密码 |
| `user_modify_name` | `backstage`,`appid`,`user`,`pass`,`name` | `code`,`msg` | |
| `user_modify_QQ` | `backstage`,`appid`,`user`,`pass`,`QQ` | `code`,`msg` | |
| `user_modify_autograph` | `backstage`,`appid`,`user`,`pass`,`autograph` | `code`,`msg` | ≤200 字 |
| `user_modify_code` | `backstage`,`appid`,`user`,`pass` | `code`,`msg` | 给该用户当前邮箱发验证码 |
| `user_modify_email` | `backstage`,`appid`,`user`,`pass`,`email`,`code` | `code`,`msg` | 校验验证码后改邮箱 |
| `user_change_email` | `backstage`,`appid`,`user`,`pass`,`email` | `code`,`msg` | 免验证码版（原版保留） |
| `user_api_sign` | `backstage`,`appid`,`user`,`pass` | `code`,`msg` | 见 5.2.3 |
| `user_api_coin` 🔑 | `backstage`,`password`,`appid`,`user`,`type`,`value` | `code`,`msg` | `type` ∈ `plus`/`reduce`；`value` 正整数 |
| `user_pening_vip` 🔑 | `backstage`,`appid`,`user`,`type`,`pay`,`value` | `code`,`msg` | `type` ∈ `plus`/`reduce`；`pay` ∈ `y`/`m`/`d`/`h` |
| `user_api_delete` 🔑 | `backstage`,`password`,`appid`,`user` | `code`,`msg` | 删用户及其流水、订单 |
| `user_judge_vip` | `backstage`,`appid`,`user`,`pass` | `code`,`msg`,`vip` | `vip:'true'`/`'false'` |

**5.2.1 注册规则（严格按序）**

```
1. 解析应用与站长（失败 → code -1）
2. app.register_enabled = 0        → { code:'0', msg: app.register_closed_msg }
3. app.register_vip_only = 1 且站长非会员 → { code:'-1', msg:'该功能只限于会员用户使用' }
4. 参数校验：user/pass 非空，pass ≥ 6 位
5. 该 appid 下用户名已存在 → { code:'-1', msg:'该账号已注册' }
6. 若要求验证码：校验 verify_codes(purpose='register', email, code) 未过期未使用
7. 插入 app_users，coin = app.register_bonus
8. 写金币流水（type='register'）
9. 插入 stats(kind='register')
10. → { code:'1', msg:'注册成功' }
```

**5.2.2 登录规则**

```
1. 解析应用与站长（失败 → code -1）
2. app.login_enabled = 0           → { code:'0', msg: app.login_closed_msg }
3. app.app_vip_only = 1 且站长非会员 → { code:'-1', msg:'该功能只限于会员用户使用' }
4. 查用户；不存在或密码错 → { code:'-1', msg:'账号或密码不正确' }
5. banned_until > now              → { code:'-2', msg:'账号已被封禁', bantime }
6. → { code:'1', msg:'登录成功', name, QQ, email, coin, autograph,
       sign:'true', time: 注册时间秒, vip:'true'/'false', viptime: 会员到期秒 }
```

**5.2.3 签到规则**

```
1. 解析应用与站长
2. app.sign_enabled = 0 → { code:'0', msg: app.sign_closed_msg }
3. 用户身份校验（backstage 也必须是该应用站长；user+pass 是终端用户）
   注意：原版这里把 backstage 当站长、user/pass 当终端用户，两者都要校验
4. 今日已签（stats 里 kind='sign' 且 occurred_on=今天 且 user_id 匹配）
   → { code:'-1', msg:'今天已经签到过了' }
5. coin += app.sign_bonus；写流水；插 stats(kind='sign')
6. → { code:'1', msg:'签到成功', coin: 新余额 }
```

**5.2.4 会员时长计算**

```
单位换算：h=1/24 天，d=1，m=30，y=365
plus  ：base = max(现有到期, now)，结果 = base + 天数
reduce：结果 = max(0, 现有到期 - 天数)
```

原版 `plus` 就是「未过期在原到期上累加」，用户续费不损失剩余天数 —— 保持一致。

### 5.3 卡密（3 个）

| 接口 | 入参 | 出参 | 规则 |
| --- | --- | --- | --- |
| `dense_api_use` | `backstage`,`appid`,`user`,`pass`,`dense` | `code`,`msg` | 见 5.3.1 |
| `dense_api_judge` | `user`,`appid`,`type` | `code`,`msg` | `type` ∈ `vip`/`coin`；有可用卡密 `code:'1'`，无则 `code:'0'` |
| `dense_api_query` 🔑 | `user`,`appid`,`key`,`type` | `code`,`msg`,`name`,`dense` | 随机取一张未使用的该类型卡密返回（供站长发卡） |

**5.3.1 使用卡密（必须原子）**

```
1. 校验站长与应用
2. 校验终端用户 user+pass
3. 查卡密：不存在 → '卡密不存在'
4. status='used' → '该卡密已被使用'；status='revoked' → '该卡密已作废'
5. expires_at 已过 → '该卡密已过期'
6. 【关键】条件更新占位，防并发双花：
   UPDATE redeem_codes SET status='used', used_by=?, used_at=NOW()
    WHERE id=? AND status='unused'
   影响行数为 0 → '该卡密刚刚已被使用，请换一张'
7. 按 kind 到账：
   coin → 加金币；vip → 加会员天数
8. → { code:'1', msg:'使用卡密成功' }
```

**第 6 步是原版最大的漏洞**（先查再改，并发下同一张卡能被刷多次）。
必须用「条件更新 + 影响行数判断」，不能用「先 select 再 update」。

### 5.4 商城（4 个）

| 接口 | 入参 | 出参 | 规则 |
| --- | --- | --- | --- |
| `shop_api_list` | `user`,`appid` | `code`,`msg`,`list` | 只返回 `status='on_sale'`；每项含 `id,name,coin,stock,sold,type,tips,fracture,introduce` |
| `shop_api_details` | `user`,`appid`,`id` | `code`,`msg`,商品字段 | |
| `shop_api_search` | `user`,`appid`,`keyword` | `code`,`msg`,`list` | `name` 或 `introduce` 模糊匹配 |
| `shop_api_buy` | `backstage`,`appid`,`user`,`pass`,`id` | `code`,`msg`,`type`,... | 见 5.4.1 |

**5.4.1 购买规则（单事务）**

```
1. 校验站长与应用；app.shop_enabled=0 → { code:'0', msg: app.shop_closed_msg }
2. 校验终端用户 user+pass
3. 商品不存在 → '商品不存在'；status≠on_sale → '商品已下架'
4. 【价格】会员且商品有折扣 → price = floor(原价 × vip_discount)，有价商品最低 1
5. 余额不足 → { code:'-1', msg:`金币不足，还差 N 个金币` }
6. 【事务】依次完成：
   a. 扣库存（条件更新，防超卖）：
      UPDATE shop_items SET stock = stock-1, sold = sold+1
       WHERE id=? AND (stock > 0 OR stock = -1)
      影响行数 0 → '商品库存不足'
   b. 扣金币 + 写流水
   c. 写 shop_orders（快照商品名与价格）
   d. 按 kind 发货：
      vip  → 加会员天数（deliver_text 存天数）
      text → 返回交付内容
7. 任一步失败整体回滚
```

### 5.5 文档（5 个）

| 接口 | 入参 | 出参 | 规则 |
| --- | --- | --- | --- |
| `file_api_establish` | `user`,`pass`,`appid`,`title`,`content` | `code`,`msg` | 建文档 |
| `dense_obtain_list` | `user`,`pass`,`appid` | `code`,`msg`,`list:[{id,title,content,time,modify}]` | 全部文档，按创建倒序 |
| `file_api_modify` | `user`,`pass`,`appid`,`id`,`title`,`content` | `code`,`msg` | |
| `file_api_delete` 🔑 | `user`,`pass`,`appid`,`key`,`id` | `code`,`msg` | |
| `file_api_query` | `user`,`appid`,`id` | `code`,`msg`,`title`,`content`,`time`,`modify` | |

### 5.6 反馈（4 个）

| 接口 | 入参 | 出参 | 规则 |
| --- | --- | --- | --- |
| `feedback_api_send` | `backstage`,`appid`,`user`,`pass`,`content` | `code`,`msg` | 校验终端用户身份 |
| `feedback_api_list` | `user`,`pass`,`appid` | `code`,`msg`,`list:[{id,user,content,time}]` | 站长看全部 |
| `feedback_api_delete` | `user`,`pass`,`appid`,`id` | `code`,`msg` | 单条删除 |
| `feedback_whole_delete` | `user`,`pass`,`appid` | `code`,`msg` | 清空该应用反馈 |

---

## 六、管理侧功能（对应原安卓管理端 5 页）

### 6.1 五个页面

| 页面 | 功能 | 需要接口 |
| --- | --- | --- |
| **上传对接实例** | 选 V3/V5 源码 → 选文件 → 上传 | `source_upload` |
| **源码审核** | 列表 → 详情 → `通过` / `不通过` | `source_list` `source_adopt` `source_no` |
| **发布商品** | 选图片 + 选文件 + 填字段 → 发布 | `shop_api_establish` |
| **发布更新** | 版本号 + 下载链接 + 更新说明 | `update_release` |
| **用户管理** | 列表 → 用户主页 → `修改会员` / `修改API` | `user_list` `user_vip` `user_api` |

### 6.2 管理 API（前缀 `/admin/api`）

同名同参，路径也带 `.php`。按域分组：

| 域 | 接口 |
| --- | --- |
| 应用管理 | `api_delete` `modify_api_name` `modify_api_login` `modify_api_register` `modify_api_registerjb` `modify_api_registervip` `modify_api_sign` `modify_api_signjb` `modify_api_shop` `modify_api_email` |
| 用户管理 | `user_list` `user_api` `user_vip` `user_api_ban` `user_api_coin` `user_api_delete` `user_whole_delete` `user_query_details` `user_search` `user_api_row` |
| 商品 | `shop_api_establish` `shop_api_modify` `shop_api_delete` `shop_whole_delete` |
| 卡密 | `dense_api_establish` `dense_api_delete` `dense_whole_delete` `dense_obtain_list` |
| 文档 | `file_api_establish` `file_api_modify` `file_api_delete` `file_obtain_list` `file_whole_delete` |
| 反馈 | `feedback_api_list` `feedback_api_delete` `feedback_whole_delete` |
| 公告/更新 | `notice_release` `update_release` |
| 源码 | `source_list` `source_adopt` `source_no` |
| 统计 | `statistics_obtain` `statistics_details` |
| 邮件 | `email_send` |

### 6.3 站长 Web 页面

对应原版根目录的 `index.php` / `zc.php` / `personal.php` / `source_upload.php` / `shop.php` 等：

| 页面 | 功能 |
| --- | --- |
| 登录 / 注册 | 站长账号；注册后可开通会员 |
| 个人中心 | 改密码、改邮箱、看会员到期 |
| 我的应用 | 建应用、看 appid 与密钥、配功能开关 |
| 源码上传 | 上传 V3/V5 源码包 |
| 精品 / 示例 | 站长发布自己的资源 |
| 支付 | 充值会员（对接易支付） |

---

## 七、业务规则汇总（容易做错的地方）

### 7.1 会员（VIP）是站长级概念

原版 `api.vip` / `api.zcvip` 判断的是**站长**是否会员，不是终端用户。
终端用户的会员是**商品买出来的**（`kind='vip'` 的商品）。

两者不要混：
| 谁 | 会员从哪来 | 影响什么 |
| --- | --- | --- |
| 站长 | 后台充值/支付 | 能否用商城、能否只允许会员注册 |
| 终端用户 | 买 VIP 商品 / 用 VIP 卡密 | 商品折扣、资料页 VIP 标识 |

### 7.2 功能关闭返回 `code:'0'`，不是 `'-1'`

客户端据此区分「被关闭」与「出错」，会展示不同提示。
关闭文案来自应用配置字段（`register_closed_msg` 等），不是写死的。

### 7.3 所有金额是整数金币

原版金币无小数。折扣计算后必须 `floor`，且**有价商品最低收 1 金币**，
否则 0.9 折可能把 1 金币的商品算成 0（用户免费拿）。

### 7.4 时间

- 对外返回：**秒级整数**
- 数据库：`DATETIME`
- 按天聚合：用**本地时区**的 `YYYY-MM-DD`

### 7.5 并发安全

| 场景 | 必须用 |
| --- | --- |
| 卡密兑换 | 条件更新 + 检查影响行数 |
| 商品扣库存 | 条件更新 + 检查影响行数 |
| 支付回调 | 只更新 `status='pending'` 的订单 |
| 金币变动 | 事务内 `SELECT ... FOR UPDATE` 或用 `SET coin = coin + ?` |

**绝对不要**「先 select 判断，再 update」——这是原版所有并发漏洞的共同来源。

### 7.6 密码与密钥

- 密码：bcrypt（cost 10~12），禁止 MD5/明文
- API 密钥 `app.secret`：`randomBytes(24).toString('hex')`
- 卡密：字符集去掉易混淆字符 `0O1IL`，4 位一组便于抄写

---

## 八、管理端界面

采用 **Vue 3 + Vite** 单页应用，形态按原安卓端的 5 个页面组织：

```
/            概览（用户数、启动数、待审核数）
/users       用户管理（表格 + 搜索 + 封禁 + 改会员 + 改金币）
/redeem      卡密（批量生成 + 导出 + 作废）
/shop        商品（列表 + 发布/编辑 + 订单）
/releases    版本（发布 + 列表）
/sources     源码审核（列表 + 详情 + 通过/不通过）
/feedback    反馈（列表 + 回复 + 删除）
/apps        我的应用（appid/密钥 + 功能开关配置）
/settings    个人中心（改密码/邮箱/会员）
```

界面风格不做要求，**功能齐全优先**。

---

## 九、实施顺序与验收

### 阶段 1：地基

- [ ] `schema.sql` 导入成功，15 张表齐全
- [ ] Knex 连接 + 启动健康检查
- [ ] 表单解析器生效（用 curl 发 `-d` 能收到参数）
- [ ] `ok()`/`fail()` 返回 `code` 为字符串

**验收**：`curl -X POST .../api/notice_obtain.php -d "user=&appid="` 返回 `{"code":"-1",...}`

### 阶段 2：核心闭环（App 能跑）

- [ ] 站长登录 + 建应用
- [ ] `user_api_register` / `user_api_land` / `user_api_sign`
- [ ] `user_api_coin` / `user_pening_vip` / `user_judge_vip`
- [ ] `dense_api_use`

**验收**：注册 → 登录 → 签到（金币增加）→ 用卡密换金币 → 重复用同一张卡被拒

### 阶段 3：内容

- [ ] 公告 / 更新 / 统计（含 `statistics_add`）
- [ ] 文档 5 个
- [ ] 反馈 4 个

### 阶段 4：商城

- [ ] 商品列表 / 详情 / 搜索
- [ ] 购买（事务 + 扣库存 + 会员折扣 + 两种交付类型）

**验收**：会员买打折商品扣对钱；库存 1 件时并发两人下单只有一人成功

### 阶段 5：管理端 API + 界面

按 §6.2 逐域补齐，界面按 §8。

### 阶段 6：邮件与支付

- [ ] nodemailer 接入（注册验证码 / 找回密码 / 改邮箱 / 发信）
- [ ] 易支付回调（`pay/notify_url` 语义：验签 → 置 paid → 到账会员）

---

## 十、明确不做的事

| 项 | 原因 |
| --- | --- |
| 三层租户 / API 空间隔离 | 原系统没有，属于另一个产品 |
| 双币种（平台币 + 空间币） | 原系统只有一种金币 |
| 论坛 / 聊天室 / 私信 / 通知 | 原系统没有 |
| 角色权限矩阵 | 原系统只有「站长 / 终端用户」两级 |
| 动态建表（`{appid}user`） | 表数量会失控，统一表 + `app_id` 更好 |

---

## 十一、交接说明

1. 先读 `schema.sql`（权威结构，字段注释里写了对应原版哪个字段）
2. 按 §9 阶段推进，每阶段跑通验收再进入下一阶段
3. §7 的并发与规则是最容易出错的地方，实现时逐条对照
4. 遇到原版行为不确定时，**保持与原版一致**优先于「我觉得更好」

需要补充的信息（实施前确认）：

- **SMTP**：服务器、端口、发信邮箱、授权码（否则 4 个邮件接口无法完成）
- **支付**：是否接易支付，商户 ID 与密钥
