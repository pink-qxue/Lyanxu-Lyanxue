<script>
import { request } from '@/utils/request.js'
import { isLogin, store } from '@/utils/store.js'

export default {
  onLaunch() {
    // 启动打点（接口不要求登录，登录了就带上用户）
    request('/api/statistics_add', isLogin() ? { user: store.profile.username } : {}, { auth: false, silent: true }).catch(() => {})
  },
  onShow() {},
  onHide() {},
}
</script>

<style>
/* ========== 设计令牌：纸白工业终端风 ========== */
page {
  --bg: #f4f3ef;
  --panel: #ffffff;
  --ink: #16181a;
  --muted: #6f7175;
  --faint: #9b9d9f;
  --line: #e3e0d7;
  --accent: #ff5a1f;
  --accent-soft: #fff9f6;
  --ok: #128a52;
  --ok-soft: #eefaf3;
  --warn: #b45309;
  --warn-soft: #fff8ec;
  --danger: #c62f2f;

  background: #f4f3ef;
  color: #16181a;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', 'Microsoft YaHei', sans-serif;
  font-size: 28rpx;
  line-height: 1.55;
}

view,
text,
input,
textarea,
button {
  box-sizing: border-box;
}

/* ========== 布局 ========== */
.page {
  min-height: 100vh;
  padding: 24rpx 24rpx 60rpx;
}

.card {
  background: #fff;
  border: 1rpx solid #e3e0d7;
  border-radius: 12rpx;
  padding: 28rpx 26rpx;
  margin-bottom: 20rpx;
}

.card-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18rpx;
}

.card-title {
  font-size: 27rpx;
  font-weight: 600;
  letter-spacing: 0.5rpx;
}

.row {
  display: flex;
  align-items: center;
}

.between {
  justify-content: space-between;
}

.grow {
  flex: 1;
  min-width: 0;
}

.grid-2 {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.grid-2 > .cell {
  width: calc(50% - 8rpx);
}

/* ========== 文字 ========== */
.muted {
  color: #6f7175;
}

.faint {
  color: #9b9d9f;
}

.small {
  font-size: 24rpx;
}

.tiny {
  font-size: 22rpx;
}

.mono,
.num {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}

.big-num {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 64rpx;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -1rpx;
}

.label {
  font-size: 23rpx;
  color: #8a8d91;
  letter-spacing: 1rpx;
  margin-bottom: 10rpx;
}

/* ========== 表单 ========== */
.field {
  margin-bottom: 26rpx;
}

.input,
.textarea {
  width: 100%;
  display: block;
  background: #fbfaf7;
  border: 1rpx solid #e3e0d7;
  border-radius: 10rpx;
  padding: 20rpx 22rpx;
  font-size: 28rpx;
  color: #16181a;
}

.input {
  /* 显式高度：uni-app H5 下 input 外层没有高度时，内层可点击区域会塌陷 */
  height: 88rpx;
  line-height: 48rpx;
}

.textarea {
  min-height: 200rpx;
  line-height: 1.6;
}

.placeholder {
  color: #b3b5b8;
  font-size: 27rpx;
}

/* ========== 按钮 ========== */
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 84rpx;
  padding: 0 30rpx;
  border-radius: 10rpx;
  font-size: 28rpx;
  font-weight: 500;
  background: #fff;
  color: #16181a;
  border: 1rpx solid #d9d6cc;
}

.btn-primary {
  background: #ff5a1f;
  border-color: #ff5a1f;
  color: #fff;
}

.btn-ghost {
  background: transparent;
  border-color: #e3e0d7;
  color: #6f7175;
}

.btn-block {
  width: 100%;
}

.btn-sm {
  height: 62rpx;
  font-size: 25rpx;
  padding: 0 22rpx;
}

.btn-disabled {
  opacity: 0.45;
}

/* ========== 标签 ========== */
.badge {
  display: inline-flex;
  align-items: center;
  height: 40rpx;
  padding: 0 14rpx;
  border-radius: 6rpx;
  font-size: 21rpx;
  letter-spacing: 0.5rpx;
  border: 1rpx solid #e3e0d7;
  color: #6f7175;
  background: #fbfaf7;
}

.badge-accent {
  border-color: #ffd8c7;
  background: #fff2ea;
  color: #d0450f;
}

.badge-ok {
  border-color: #cdeadd;
  background: #eefaf3;
  color: #128a52;
}

.badge-warn {
  border-color: #f2e0bf;
  background: #fff8ec;
  color: #b45309;
}

/* ========== 其它 ========== */
.empty {
  padding: 70rpx 0;
  text-align: center;
  color: #9b9d9f;
  font-size: 25rpx;
}

.divider {
  height: 1rpx;
  background: #eeebe2;
  margin: 20rpx 0;
}

.tap {
  opacity: 0.7;
}
</style>
