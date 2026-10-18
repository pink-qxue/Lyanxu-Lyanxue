# 澜枢 · 涟雪云 · 移动端（uni-app）

配套后端：本仓库 `src/`（Node.js + Fastify）。Vue 3 + uni-app，一套代码可编译到 H5 / Android / iOS / 微信小程序。

## 一、改配置

打开 `config.js`，只改这三项：

```js
export const APP = {
  baseUrl: 'http://cloud.lyanxu.cn:106',  // 你部署的站点地址，末尾不带斜杠
  appid: 'demo0001',                       // 站长后台「我的应用」里的 appid
  backstage: 'admin',                      // 站长账号（不是终端用户账号）
}
```

> `backstage` 是站长用户名，接口靠它定位应用；终端用户登录后会自动带上 `user + pass`。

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
├── config.js              站点地址 / appid / 站长账号
├── manifest.json          应用信息（App 图标、权限、包名）
├── pages.json             路由与 tabBar
├── App.vue                全局样式 + 启动打点
├── utils/
│   ├── request.js         form-urlencoded 请求封装 + code 分发
│   ├── store.js           登录态（账号密码存本地）
│   ├── api.js             登录 / 刷新资料
│   └── format.js          时间、复制、弹窗
└── pages/
    ├── index/index        首页：公告、数据、签到、功能入口
    ├── login/login        登录 / 找回密码
    ├── register/register  注册（含邮箱验证码）
    ├── shop/list          商城列表 + 搜索
    ├── shop/detail        商品详情 + 兑换
    ├── redeem/redeem      卡密兑换
    ├── docs/list          文档列表
    ├── docs/detail        文档详情
    ├── feedback/feedback  提交反馈 + 我的反馈
    └── mine/              我的 / 编辑资料
```

## 四、接口约定（后端）

- 全部 `POST` + `application/x-www-form-urlencoded`
- 必带 `appid` + `backstage`；需要用户身份的再带 `user` + `pass`
- 响应 `code` 是字符串：`'1'` 成功 / `'-1'` 失败 / `'0'` 功能关闭 / `'-2'` 封禁
- 已封禁（`'-2'`）会清空本地登录态并弹窗提示

## 五、注意

- 服务端没有 token，**密码保存在本机**（uni storage）。公共设备用完请退出登录。
- H5 下跨域：如果 H5 页面和服务端不同源，需要在 Fastify 侧开 CORS，或用 HBuilderX 的内置代理。App / 小程序不受此限制。
- `manifest.json` 里的 `appid`（DCloud 应用标识）为空，打包前在 HBuilderX 里点「重新获取」生成。
