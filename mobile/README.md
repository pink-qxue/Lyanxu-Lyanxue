# 澜枢 · 涟雪云 · 站长移动端（uni-app）

> 本目录是 **uni-app 移动端**工程；网页管理后台见 `web/`，后端服务见 `src/`。

配套后端：本仓库 `src/`（Node.js + Fastify）。Vue 3 + uni-app，一套代码可编译到 H5 / Android / iOS / 微信小程序。

> **这是「站长管理台」**，不是给终端用户用的客户端。
> 登录用的是**站长账号**（`admin` 表），登录后管理用户、卡密、商品、反馈；终端用户端留给 App 侧单独开发。

## 一、改配置

打开 `config.js`，一般只需要改一项：

```js
export const APP = {
  baseUrl: 'http://cloud.lyanxu.cn:106', // 你部署的站点地址，末尾不带斜杠
  appid: '',                             // 留空 = 登录后自动选中账号下第一个应用
}
```

登录的站长账号不写死在配置里，在登录页输入即可。

## 二、运行

**方式 A：HBuilderX（推荐，最简单）**

1. HBuilderX → 文件 → 打开目录 → 选择本 `mobile` 文件夹
2. 运行 → 运行到浏览器 / 运行到手机或模拟器
3. 打包 App：发行 → 原生 App-云打包

**方式 B：命令行（只跑 H5 预览）**

需自行补 `package.json`（HBuilderX 项目不带依赖清单）：

```bash
npm i -D vite @dcloudio/vite-plugin-uni
npm i @dcloudio/uni-app @dcloudio/uni-h5 vue
npx uni -p h5
```

## 三、目录

```
mobile/
├── config.js               站点地址 / 默认 appid
├── manifest.json          应用信息（App 图标、权限、包名）
├── pages.json              路由与 tabBar（5 个页签）
├── preview.html            纯静态界面预览（浏览器直接打开看版式）
├── App.vue                 全局设计令牌 + 启动校验令牌
├── utils/
│   ├── request.js          form-urlencoded 请求封装 + Bearer 令牌 + code 分发
│   ├── store.js            登录态（token / 站长 / 应用列表 / 当前 appid）
│   ├── api.js              站长管理接口封装
│   └── format.js           时间、复制、弹窗
└── pages/
    ├── index/index         概览：核心指标、本月趋势、待处理反馈、快捷入口
    ├── users/list          用户列表 + 搜索 + 分页
    ├── users/detail        用户详情：加/扣金币、调会员、封禁/解封、删除
    ├── redeem/list         卡密：批量生成、复制、作废、状态筛选
    ├── shop/list           商品：上下架、编辑、删除
    ├── shop/edit           商品新建 / 编辑
    ├── feedback/list       意见反馈：回复、删除
    ├── mine/mine           站长信息、应用切换、新建应用、改密码/邮箱、退出
    ├── login/login         站长登录
    └── register/register   站长注册
```

## 四、接口约定（后端）

- 全部 `POST` + `application/x-www-form-urlencoded`
- 鉴权：`Authorization: Bearer <token>`（登录/注册返回的 `token`）
- 除登录/注册外，管理接口还要带 `appid`，指明操作哪个应用
- 响应 `code` 是字符串：`'1'` 成功 / `'-1'` 失败 / `'0'` 功能关闭
- 令牌过期（`msg` 含「登录状态已失效」）→ 自动清空登录态并回登录页

对应接口一览：

| 场景 | 接口 |
| --- | --- |
| 登录 / 注册 | `/admin/api/login`、`/admin/api/register` |
| 当前站长 / 应用 | `/admin/api/me`、`/admin/api/apps_list`、`/admin/api/api_create` |
| 概览 | `/admin/api/statistics_obtain`、`/admin/api/statistics_details` |
| 用户 | `user_list`、`user_query_details`、`user_api_coin`、`user_vip`、`user_api_ban`、`user_api_delete` |
| 卡密 | `dense_api_establish`、`dense_obtain_list`、`dense_api_delete` |
| 商品 | `shop_obtain_list`、`shop_api_establish`、`shop_api_modify`、`shop_api_delete` |
| 反馈 | `feedback_api_list`、`feedback_reply`、`feedback_api_delete` |
| 账号 | `/admin/api/password`、`/admin/api/email`、`/admin/api/logout` |

> 注意：**终端用户侧**接口（`/api/...`）仍然沿用原来的约定——要带 `appid + backstage`（站长账号），
> 再带 `user + pass`。那是留给 App 客户端 / iApp 兼容用的，和这里的站长端不是一套。

## 五、注意

- 本端**不保存密码**，只保存令牌；令牌失效重新登录即可。
- H5 下跨域：如果页面和接口不同源，服务端已开 CORS；也可用 `manifest.json` 里的 `h5.devServer` 代理。
- `manifest.json` 里的 `appid`（DCloud 应用标识）为本项目生成的 `__UNI__F00FC51`，重新打包可保留。
