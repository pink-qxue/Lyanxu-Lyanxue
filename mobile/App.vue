<script>
/**
 * App 根组件
 *
 * 注意：uni-app 的 App.vue 不允许在 template 里写内容（写了也不保证渲染），
 * 所以开场动画放在 pages/launch/launch.vue —— 它是 pages 数组的第一项，
 * 也就是 App 真正的启动页。这里只处理全局逻辑。
 */
import { isLogin, saveAuth, clearAuth } from '@/utils/store.js'
import { adminMe } from '@/utils/api.js'

export default {
  onLaunch() {
    // 有本地令牌就先静默校验一次，顺便把应用列表刷新到最新
    if (!isLogin()) return
    adminMe()
      .then((r) => saveAuth({ admin: r.admin, apps: r.apps }))
      .catch(() => {
        // 令牌失效：清掉即可，真正跳登录由页面里的 guard 负责
        clearAuth()
      })
  },
}
</script>

<style>
/* ===================================================================
 * 澜枢 · 涟雪云 · 移动端视觉系统（uni-app x 版）
 * 风格：Material 3 Expressive —— 大圆角、糖果色块、pill 胶囊、柔和阴影
 *
 * 设计令牌（uvue 不支持 css 变量，全部字面量）：
 *   底色      #F7F4E9 暖奶白
 *   卡面      #FFFFFF 大圆角 36rpx + 柔和阴影
 *   主色      #E8450F 品牌橙（关键动作 / 信号）
 *   辅色      紫 #7C5CFF · 绿 #3E8E5A · 黄 #F2DD4E · 珊瑚 #F2B8A2
 *   文字      #1B1B18 / 弱 #6E6E64 / 更弱 #A5A49A
 *   形状      卡 36rpx · 容器 28rpx · 按钮/标签/分段 全胶囊 999rpx
 * =================================================================== */

/* uvue 不支持 `page` 选择器，页面底色统一走 pages.json 的 backgroundColor，
   全局文字默认值挂在根容器 .page-wrap 上（text 会继承 color / font-size） */

/* ---- 设计令牌 CSS 变量（Vue3 版恢复；PfPage / PfShell / Intro 依赖） ---- */
page {
  --paper: #f2f4fa;
  --paper-2: #ffffff;
  --ink: #131a30;
  --muted: #5a6478;
  --faint: #9aa3bd;
  --line: rgba(19, 26, 48, 0.14);
  --line-2: rgba(19, 26, 48, 0.08);
  --line-3: rgba(19, 26, 48, 0.045);
  --sig: #0eb58a;
  --sig-line: rgba(14, 181, 138, 0.4);
  --mono: 'Droid Sans Mono', 'Courier New', Consolas, monospace;
}

/* H5 宽屏：页面列限宽居中后，两侧露出的区域铺冷灰蓝底色 */
/* #ifdef H5 */
body {
  background-color: #e4e9f4;
}
/* #endif */

/* 关键：这些类都是 width:100% + padding 组合，默认 content-box 会把实际宽度
   撑到 100% + 左右 padding，整页被顶出屏幕右侧（右边缘被切）；
   统一 border-box 让 padding 计入宽度 */
.page,
.page-wrap,
.page-scroll,
.card,
.cell,
.cell-box,
.mod,
.input,
.textarea,
.btn {
  box-sizing: border-box;
}

.page {
  flex: 1;
  width: 100%;
  padding: 32rpx 32rpx 60rpx;
}

/* tab 页根容器：撑满 + 入场动画挂在这里 */
.page-wrap {
  flex: 1;
  width: 100%;
  background-color: #f2f4fa;
  color: #131a30;
  font-size: 28rpx;
  line-height: 1.55;
}

/* 滚动容器：uni-app x 页面默认不滚动，内容必须包 scroll-view */
.page-scroll {
  flex: 1;
  width: 100%;
}

/* 关键：dist-x 的 scroll-view 内部滚动层没有默认高度规则，
   不补这条内层永远按内容长高、永不触发滚动 */
.page-scroll .uni-scroll-view {
  height: 100%;
}

/* 关键：内容层不能 flex:1 —— 在限高的滚动容器里会被压缩到一屏高，
   超出部分被 overflow 裁掉，滚动永远不触发；必须让内容自然长高 */
.page-scroll .page {
  flex: 0 0 auto;
  height: auto;
}

/* 入场动画：onReady 后加 page-in 触发，transform 不挂在 page-wrap 上以免影响 fixed 导航 */
.page-anim {
  opacity: 0;
  transform: translateY(28rpx);
  transition-property: opacity, transform;
  transition-duration: 300ms;
  transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
}

.page-anim.page-in {
  opacity: 1;
  transform: translateY(0);
}

/* tab 页：给底部半透明导航让出空间（原左侧让位已废除） */
.rail-page {
  padding-bottom: 240rpx;
}

.card {
  background-color: #ffffff;
  border-radius: 36rpx;
  padding: 32rpx 30rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 6rpx 20rpx rgba(19, 26, 48, 0.07);
}

.card-flat {
  padding: 0;
  overflow: hidden;
}

.card-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 22rpx;
}

.card-title {
  font-size: 30rpx;
  font-weight: 700;
}

.row {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.between {
  justify-content: space-between;
}

.grow {
  flex: 1;
}

/* uvue 的 gap 无效，用子项外边距代替 */
.grid-2 {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: space-between;
}

.grid-2 > .cell {
  width: 48.5%;
  margin-bottom: 18rpx;
}

/* ========== 文字 ========== */
.muted {
  color: #6f7890;
}

.faint {
  color: #9aa3bd;
}

.small {
  font-size: 26rpx;
}

.tiny {
  font-size: 23rpx;
}

.strong {
  font-weight: 700;
}

.b {
  font-weight: 700;
}

.mono,
.num {
  font-family: monospace;
}

.big-num {
  font-family: monospace;
  font-size: 64rpx;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -1rpx;
}

.label {
  font-size: 22rpx;
  color: #9aa3bd;
  letter-spacing: 1.6rpx;
  font-family: monospace;
  margin-bottom: 10rpx;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ========== 表单 ========== */
.field {
  margin-bottom: 24rpx;
}

.input,
.textarea {
  width: 100%;
  background-color: #eaeef7;
  border-width: 0;
  border-radius: 28rpx;
  padding: 22rpx 26rpx;
  font-size: 29rpx;
  color: #131a30;
}

.input {
  height: 92rpx;
}

.textarea {
  min-height: 200rpx;
  line-height: 1.6;
}

.placeholder {
  color: #9aa3bd;
  font-size: 27rpx;
}

/* ========== 按钮（全胶囊） ========== */
.btn {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  height: 92rpx;
  padding: 0 36rpx;
  border-radius: 999rpx;
  font-size: 28rpx;
  font-weight: 600;
  background-color: #e7ebf4;
  color: #131a30;
  border-width: 0;
  line-height: 1;
  transition-property: background-color, opacity;
  transition-duration: 180ms;
  transition-timing-function: ease-out;
}

.btn-primary {
  background-color: #0eb58a;
  color: #ffffff;
  box-shadow: 0 6rpx 16rpx rgba(14, 181, 138, 0.3);
}

.btn-ghost {
  background-color: transparent;
  border-width: 2rpx;
  border-style: solid;
  border-color: rgba(19, 26, 48, 0.14);
  color: #6f7890;
}

.btn-danger {
  background-color: #fbe9e4;
  color: #c2341a;
}

.btn-block {
  width: 100%;
}

.btn-sm {
  height: 64rpx;
  font-size: 25rpx;
  padding: 0 26rpx;
}

.btn-disabled {
  opacity: 0.4;
}

/* 点击态：uvue 没有 :active，统一用 hover-class */
.hov {
  background-color: rgba(19, 26, 48, 0.06);
  border-radius: 999rpx;
}

/* ========== 标签（pill 彩底） ========== */
.badge {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 42rpx;
  padding: 0 18rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
  letter-spacing: 1rpx;
  font-family: monospace;
  color: #6f7890;
  background-color: #eaeef7;
  transition-property: background-color, color;
  transition-duration: 220ms;
  transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
}

.badge-accent {
  color: #0eb58a;
  background-color: #d9f6ec;
}

.badge-ok {
  color: #2e6b45;
  background-color: #ddf0c8;
}

.badge-warn {
  color: #8a6a00;
  background-color: #f8eec2;
}

.badge-danger {
  color: #c2341a;
  background-color: #fbe9e4;
}

/* ========== 列表 ========== */
.li {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 26rpx 20rpx;
  background-color: transparent;
}

.li-title {
  font-size: 30rpx;
  font-weight: 600;
}

.li-sub {
  font-size: 24rpx;
  color: #9aa3bd;
  margin-top: 6rpx;
  font-family: monospace;
}

.avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 999rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  background-color: #e6dffc;
  color: #5b43c8;
  font-size: 28rpx;
  font-weight: 700;
  font-family: monospace;
  margin-right: 18rpx;
}

/* ========== 分段筛选（胶囊组） ========== */
.seg {
  display: flex;
  flex-direction: row;
  background-color: #e7ebf4;
  border-radius: 999rpx;
  padding: 6rpx;
  margin-bottom: 18rpx;
}

.seg-item {
  flex: 1;
  height: 68rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  color: #6f7890;
  border-radius: 999rpx;
  transition-property: background-color, color;
  transition-duration: 240ms;
  transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
}

.seg-item.on {
  background-color: #131a30;
  color: #ffffff;
  font-weight: 600;
}

.dot {
  font-size: 20rpx;
  color: #0eb58a;
  margin-left: 4rpx;
  font-family: monospace;
}

/* ========== 数据格 ========== */
.cell-box {
  background-color: #ffffff;
  border-radius: 28rpx;
  padding: 24rpx 26rpx;
  overflow: hidden;
  box-shadow: 0 4rpx 14rpx rgba(19, 26, 48, 0.06);
}

/* ========== 其它 ========== */
.empty {
  padding: 70rpx 0;
  text-align: center;
  color: #9aa3bd;
  font-size: 24rpx;
  font-family: monospace;
  letter-spacing: 1rpx;
}

.divider {
  height: 2rpx;
  background-color: rgba(19, 26, 48, 0.06);
  border-radius: 2rpx;
  margin: 20rpx 0;
}

.tap {
  opacity: 0.7;
}

.footer {
  text-align: center;
  padding: 30rpx 0 10rpx;
  letter-spacing: 2rpx;
  color: #9aa3bd;
  font-size: 20rpx;
  font-family: monospace;
}

.hero-line {
  height: 6rpx;
  border-radius: 6rpx;
  background-color: #0eb58a;
}

.pf-band {
  height: 6rpx;
  border-radius: 6rpx;
  background-color: #0eb58a;
}

/* ===================================================================
 * 深色主题（参考深海军蓝工作台）
 * 页面根元素绑定 :class="themeCls"（utils/theme.uts）后生效
 * =================================================================== */
.theme-dark {
  background-color: #0b1126;
  color: #e9edf9;
  /* 深色下同步翻转 CSS 变量，PfPage / PfShell / Intro 跟随换肤 */
  --paper: #0b1126;
  --paper-2: #141c3a;
  --ink: #e9edf9;
  --muted: #aab4d4;
  --faint: #6f7ba0;
  --line: rgba(233, 237, 249, 0.16);
  --line-2: rgba(233, 237, 249, 0.1);
  --line-3: rgba(233, 237, 249, 0.06);
}

.theme-dark .card,
.theme-dark .cell-box,
.theme-dark .mod {
  background-color: #141c3a;
  box-shadow: 0 6rpx 20rpx rgba(0, 0, 0, 0.25);
}

.theme-dark .muted {
  color: #9aa4c4;
}

.theme-dark .faint,
.theme-dark .li-sub,
.theme-dark .footer {
  color: #5e6a92;
}

.theme-dark .input,
.theme-dark .textarea {
  background-color: #1a2347;
  color: #e9edf9;
}

.theme-dark .placeholder {
  color: #5e6a92;
}

.theme-dark .seg {
  background-color: #1a2347;
}

.theme-dark .seg-item {
  color: #9aa4c4;
}

.theme-dark .seg-item.on {
  background-color: #2bd9a6;
  color: #0b1126;
}

.theme-dark .btn {
  background-color: #1a2347;
  color: #e9edf9;
}

.theme-dark .btn-primary {
  background-color: #2bd9a6;
  color: #0b1126;
  box-shadow: 0 6rpx 16rpx rgba(43, 217, 166, 0.3);
}

.theme-dark .btn-ghost {
  border-color: rgba(255, 255, 255, 0.2);
  color: #9aa4c4;
}

.theme-dark .btn-danger {
  background-color: rgba(255, 107, 107, 0.14);
  color: #ff9292;
}

.theme-dark .badge {
  background-color: #1a2347;
  color: #9aa4c4;
}

.theme-dark .badge-accent,
.theme-dark .badge-ok {
  color: #2bd9a6;
  background-color: rgba(43, 217, 166, 0.14);
}

.theme-dark .badge-warn {
  color: #ffc94d;
  background-color: rgba(255, 201, 77, 0.12);
}

.theme-dark .badge-danger {
  color: #ff9292;
  background-color: rgba(255, 107, 107, 0.12);
}

.theme-dark .hov {
  background-color: rgba(255, 255, 255, 0.08);
}

.theme-dark .divider {
  background-color: rgba(255, 255, 255, 0.08);
}

.theme-dark .empty {
  color: #5e6a92;
}

.theme-dark .hero-line,
.theme-dark .pf-band {
  background-color: #2bd9a6;
}

.theme-dark .dot {
  color: #2bd9a6;
}
</style>
