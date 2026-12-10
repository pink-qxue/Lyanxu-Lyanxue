# 澜枢 · 涟雪云 · 移动端（uni-app x）

移动端的**完整工程**，uvue + UTS 实现，功能与 `mobile/`（uni-app Vue3）一致：
站长管理台 13 页 + 平台后台 9 页 + 站长社区，共 22 个页面、3 个组件。

`mobile/` 保留在仓库里作为回滚版本，但**不再作为交付物**——移动端以本目录为准。

## 怎么跑

### HBuilderV（本机在 D:\HBuilderV-Alpha）

1. **文件 → 打开文件夹**，选 `D:/项目/SaaS后台/mobile-x`（打开的是项目目录本身，不是仓库根）
2. 确认左侧能看到 `manifest.json`、`App.uvue`、`main.uts`、`pages.json` —— 有这几个才是被识别成 uni-app x 项目
3. 运行：菜单 **运行 → uni-app 运行自动化测试 → Web-Chrome**
   （或 `Ctrl+Shift+P` 输入「uni-app 运行自动化测试」再选 Web-Chrome）
4. 第一次跑会自动下载 uni-app x 的 web 编译器，输出面板（输出 → uni-app）会打印
   `http://localhost:xxxx`，Chrome 会自动打开这个地址
5. 想在 HBuilderV 内置浏览器里看，把 `.hbuilderv/launch.json` 的 `url` 改成上面打印的端口
   （现在写的是 8090，对应 `manifest.json → h5.devServer.port`；如果 HBuilderV 自己分配了别的端口，以打印的为准）
6. 安卓真机：同菜单选 **Android**，需先连手机（开发者模式 + USB 调试），首次会自动装基座
7. 发版：菜单 **发行 → 网站-PC Web或手机H5**（H5）或 **发行 → App-Android/iOS-云打包**

### HBuilderX（经典版，备用，本机在 D:\HBuilderX.5.23.2026080626）

1. 文件 → 打开目录，选 `D:/项目/SaaS后台/mobile-x`
2. 首次打开若提示「项目类型」，选 **uni-app x**
3. 运行 → 运行到浏览器 → Chrome / 运行到手机或模拟器 → Android App 基座

> 换机器部署时改 `config.uts` 里的 `baseUrl`（现在是 `http://cloud.lyanxu.cn:106`）。

## 页面清单

| 分组 | 页面 |
|---|---|
| 启动 | `pages/launch/launch`（开场动画） |
| 站长 | `pages/index/index`、`users/list`、`users/detail`、`redeem/list`、`shop/list`、`shop/edit`、`feedback/list`、`docs/api`、`community/square`、`mine/mine` |
| 身份 | `pages/login/login`、`pages/register/register` |
| 平台 | `platform/login`、`platform/home`、`platform/bosses`、`platform/apps`、`platform/square`、`platform/users`、`platform/logs`、`platform/admins`、`platform/me` |

## 迁移对照（vue → uvue）

| 项目 | mobile/（Vue3） | mobile-x/（uni-app x） |
|---|---|---|
| 文件后缀 | `.vue` | `.uvue` |
| 脚本 | `<script setup>` JS | `<script setup lang="uts">` 强类型 |
| 工具模块 | `utils/*.js` | `utils/*.uts` |
| 入口 | `main.js` + `App.vue` | `main.uts` + `App.uvue` |
| 设计令牌 | `--paper` 等 CSS 变量 | **字面量**（uvue 不支持 `var()`） |
| 卡片角标 | `::before` 方块 | 左边框 3rpx 橙色信号条 |
| 标题细条 | `::before` 伪元素 | `.card-title` 自身左边框 |
| 点击态 | `:active` | `hover-class="hov"`（脚本自动补到可点 view 上） |
| 入场动画 | CSS `@keyframes` | 去掉（uvue 不支持），改成 JS 推进度 |
| 启动动画 | SVG 校准环 + keyframes | 同心圆 + 六臂雪花视图，`p`（0→1）驱动 |
| 网格背景 | `linear-gradient` 画线 | 去掉（uvue 只支持纯色底） |
| 间距 | `gap` | 子项 `margin`（`gap` 无效） |
| `calc()` | 支持 | 不支持，改成百分比 |
| `v-model.trim` | 支持 | 不支持修饰符，已改成 `v-model` |

## 工具链

仓库根目录下：

```bash
node scripts/uvue-migrate.mjs   # 从 mobile/ 机械转换（只覆盖 pages/components）
node scripts/uvue-postfix.mjs   # 转换后的修补：hover-class、类型、pad2、样式规范化
node scripts/uvue-check.mjs     # 脚本按 TS 解析 + 模板标签配对
node scripts/uvue-audit.mjs     # 扫 uvue 不支持的写法，应为 0
python scripts/pack-mobile.py   # 只打移动端一个 zip
```

手写、**不要被转换脚本覆盖**的文件：`App.uvue`、`components/Intro.uvue`、
`pages/launch/launch.uvue`、`utils/*.uts`。

## 已知限制

- uvue 无 `:active`，按压反馈统一走 `hover-class`，粒度比原来粗
- 没有 `@keyframes`，所有入场动效退化为「静态 + 硬切」
- 启动动画由 CSS 动画改成 JS 逐帧推进，观感接近但不再是 SVG 校准环
- App 端（uts2kt）要求强类型，函数参数已批量补 `any`；若 HBuilderX 报类型错误，按提示补具体类型即可
