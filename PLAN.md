# Node 重写版 · 实施计划

> 目标：完全按原「居流后台 PHP + iApp」的功能重写，运行时换成 Node。
> 不保留旧的三层 SaaS 结构、双币种、空间隔离等设计 —— 只对齐原系统。

---

## 一、重写范围

| 层 | 原版 | 新实现 |
| --- | --- | --- |
| 数据 | MySQL，每站点动态建表 | MySQL，统一表 + `app_id` 外键（见 `schema.sql`） |
| 用户侧 API | `api/*.php`（约 34 个） | `POST /api/*.php` 同名同参 |
| 管理侧 API | `admin/api/*.php`（约 34 个） | `POST /admin/api/*.php` 同名同参 |
| 管理端界面 | 安卓 iApp（5 页） | Web 管理后台（表格 + 表单） |
| 用户端 | 安卓 iApp | 不改（继续用原 App） |
| 邮件 | phpmailer | nodemailer |
| 支付 | 易支付（epay） | 保留同样的回调契约 |

**关键兼容点**（必须做到，否则原 App 用不了）：

- 路径带 `.php`
- 接受 `application/x-www-form-urlencoded`
- 入参 `backstage` / `user` / `appid` / `pass` / `key`
- 出参 `{ code, msg, ... }`，code 为字符串 `'1'` / `'-1'` / `'0'` / `'-2'`

---

## 二、数据表（已完成）

`schema.sql` 共 15 张表，逐表注明对应原版哪张表/哪些字段：

```
admin         站长账号（原 user 中站长部分）
api_apps      对接应用 + 功能开关（原 api）
app_users     终端用户（原 {appid}user）
app_coins     金币流水（新增，原版无）
shop_items    商品（原 {appid}sc）
shop_orders   订单（新增，原版无）
redeem_codes  卡密
pay_orders    支付订单（原 pay_order）
documents     文档
feedbacks     反馈
sources       源码/作品（原 iapp）
releases      版本更新（原 gxbb/gxlj/gxnr）
notices       公告
stats         统计打点
verify_codes  邮箱验证码（新增）
```

---

## 三、用户侧 API（24 个，App 调用的）

| # | 接口 | 状态 |
| --- | --- | --- |
| 1 | `notice_obtain` 获取公告 | 待写 |
| 2 | `update_obtain` 获取更新 | 待写 |
| 3 | `statistics_obtain` 获取统计 | 待写 |
| 4 | `statistics_add` 添加启动 | 待写 |
| 5 | `statistics_details` 启动详情 | 待写 |
| 6 | `email_send` 发送邮件 | 待写（需 SMTP） |
| 7 | `user_obtain_code` 注册验证码 | 待写（需 SMTP） |
| 8 | `user_api_register` 注册 | 待写 |
| 9 | `user_retrieve_email` 密码找回 | 待写（需 SMTP） |
| 10 | `user_api_land` 登录 | 待写 |
| 11 | `user_obtain_list` 用户列表 | 待写 |
| 12 | `user_modify_pass` 改密码 | 待写 |
| 13 | `user_modify_name` 改昵称 | 待写 |
| 14 | `user_modify_QQ` 改 QQ | 待写 |
| 15 | `user_modify_autograph` 改签名 | 待写 |
| 16 | `user_modify_code` 改邮箱验证码 | 待写（需 SMTP） |
| 17 | `user_modify_email` 改邮箱 | 待写 |
| 18 | `user_change_email` 改邮箱（免验证码） | 待写 |
| 19 | `user_api_sign` 签到 | 待写 |
| 20 | `user_api_coin` 增减金币 | 待写 |
| 21 | `user_pening_vip` 增减会员 | 待写 |
| 22 | `user_api_delete` 删除用户 | 待写 |
| 23 | `user_judge_vip` 验证会员 | 待写 |
| 24 | `dense_api_use` 使用卡密 | 待写 |
| 25 | `dense_api_judge` 是否有卡密 | 待写 |
| 26 | `dense_api_query` 随机输出卡密 | 待写 |
| 27 | `file_api_establish` 创建文档 | 待写 |
| 28 | `dense_obtain_list` 文档列表 | 待写 |
| 29 | `file_api_modify` 修改文档 | 待写 |
| 30 | `file_api_delete` 删除文档 | 待写 |
| 31 | `file_api_query` 查询文档 | 待写 |
| 32 | `feedback_api_send` 提交反馈 | 待写 |
| 33 | `feedback_api_list` 反馈列表 | 待写 |
| 34 | `feedback_api_delete` 删除反馈 | 待写 |
| 35 | `feedback_whole_delete` 删除全部反馈 | 待写 |
| 36 | `shop_api_list` 商品列表 | 待写 |
| 37 | `shop_api_buy` 购买商品 | 待写 |
| 38 | `shop_api_details` 商品详情 | 待写 |
| 39 | `shop_api_search` 搜索商品 | 待写 |

---

## 四、管理侧（对应 iApp 的 5 个页面）

| 页面 | 功能 | 对应接口 |
| --- | --- | --- |
| 上传对接实例 | 上传 V3/V5 源码 | `source_upload` |
| 源码审核 | 列表 → 详情 → 通过/不通过 | `source_list` `source_adopt` `source_no` |
| 发布商品 | 图片 + 文件 + 发布 | `shop_api_establish` `boutique_upload` |
| 发布更新 | 版本号 + 链接 + 说明 | `update_release` |
| 用户管理 | 列表 → 主页 → 改会员/改API | `user_list` `user_vip` `user_api` |

另有后台 API：`api_delete`、`modify_api_*`（登录/注册/签到/商城/邮箱/名称）、`notice_release`、`email_send`、`file_*`、`feedback_*`、`shop_*`、`dense_*`。

---

## 五、推进顺序

1. **地基**：schema（已完成）+ 数据库连接 + 站长登录 + `api_apps` 增删改
2. **用户侧核心**：注册 / 登录 / 签到 / 金币 / 会员 / 卡密（这 6 个通了 App 就能跑起来）
3. **内容**：公告 / 更新 / 文档 / 反馈
4. **商城**：商品列表 / 详情 / 购买
5. **管理端 API**：用户管理、源码审核、发布商品/更新
6. **管理端界面**：Web 后台（表格 + 表单）
7. **邮件与支付**：nodemailer + 易支付回调

---

## 六、需要你确认的两件事

1. **管理端界面形式**：原版是安卓 App。新项目要
   - (A) 做 Web 管理后台（浏览器直接用），还是
   - (B) 保持给安卓 App 调用的管理 API，不做界面？

2. **邮件**：需要发信邮箱的 SMTP 地址 / 账号 / 授权码。
   不给的话，注册验证码、找回密码、修改邮箱这 4 个接口无法完成。

---

## 七、与原版的差异（我建议保留的改进）

| 项 | 原版 | 新实现 | 原因 |
| --- | --- | --- | --- |
| 动态建表 | 每站点一套表 | 统一表 + app_id | 否则表数量失控，无法备份 |
| 密码 | 明文/弱哈希 | bcrypt | 安全 |
| 密钥 | `strtotime(time)` 可推算 | 独立随机 secret | 原版密钥可被推算 |
| 金币 | 直接改字段 | 同时写流水 | 否则无法对账 |
| 库存 | 先查再改 | 条件更新 | 防超卖 |
