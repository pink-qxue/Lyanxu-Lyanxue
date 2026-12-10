<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page login-page">    <view class="head">
      <view class="row between">
        <view>
          <view class="brand"><text>澜枢 · 涟雪云</text></view>
          <view class="tiny mono faint" style="letter-spacing: 2rpx"><text>MOBILE CONSOLE</text></view>
        </view>
        <view class="badge badge-accent"><text>站长端</text></view>
      </view>
      <view class="hero-line"></view>
      <view class="tiny faint"><text>用站长账号登录，进入手机管理台</text></view>
    </view>

    <!-- 校准环装饰：uvue 不支持 svg，用同心圆 + 六臂雪花拼 -->
    <view class="ornament">
      <view class="or-ring or1"></view>
      <view class="or-ring or2"></view>
      <view class="or-arm a0"></view>
      <view class="or-arm a60"></view>
      <view class="or-arm a120"></view>
      <view class="or-core"></view>
    </view>

    <view class="card login-card">
      <view class="seg seg-anim" v-if="pp.enabled">
        <view class="seg-item" :class="{ on: channel === 'passport' }" @click="channel = 'passport'" hover-class="hov">
          <text class="seg-label">澜枢通行证</text>
        </view>
        <view class="seg-item" :class="{ on: channel === 'local' }" @click="channel = 'local'" hover-class="hov">
          <text class="seg-label">本站账号</text>
        </view>
        <!-- 切换时滑动的信号条：终端风，硬切换而非缓动 -->
        <view class="seg-bar" :class="{ right: channel === 'local' }"></view>
      </view>

      <view class="tiny faint pp-tip" v-if="channel === 'passport'"><text>
        澜枢统一账号，涟雪云 / 传枢阁通用；首次登录会自动建一份本站站长档案。
      </text></view>

      <view class="field">
        <view class="label"><text>{{ channel === 'passport' ? '通行证账号 / PASSPORT' : '站长账号 / ACCOUNT' }}</text></view>
        <input
          class="input"
          v-model="form.username"
          :placeholder="channel === 'passport' ? '在澜枢注册的用户名' : '请输入站长账号'"
          placeholder-class="placeholder"
          :adjust-position="true"
        />
      </view>
      <view class="field">
        <view class="label"><text>密码 / PASSWORD</text></view>
        <view class="pwd">
          <input
            class="input grow"
            v-model="form.password"
            :password="!showPwd"
            placeholder="请输入密码"
            placeholder-class="placeholder"
            @confirm="submit"
          />
          <text class="eye" @click="showPwd = !showPwd">{{ showPwd ? '隐藏' : '显示' }}</text>
        </view>
      </view>

      <button class="btn btn-primary btn-block" :class="{ 'btn-disabled': loading }" :disabled="loading" @click="submit">
        {{ loading ? '登录中…' : '登 录' }}
      </button>

      <view class="row between" style="margin-top: 26rpx">
        <text class="small" style="color: #6b6f62" @click="goRegister">没有站长账号？注册</text>
        <text class="small" style="color: #0eb58a" @click="goWeb">用电脑端后台 ›</text>
      </view>
    </view>

    <view class="hint">
      <view class="hint-row"><text class="hint-mk">·</text><view class="hint-tx"><text class="tiny faint">这里登录的是<text class="b">站长账号</text>（管理端），不是终端用户的账号。</text></view></view>
      <view class="hint-row"><text class="hint-mk">·</text><view class="hint-tx"><text class="tiny faint"><text class="b">澜枢通行证</text>就是澜枢主站的账号，一次注册涟雪云 / 传枢阁通用；首次登录会自动建一份本站站长档案，也可以继续用本站账号密码。</text></view></view>
      <view class="hint-row"><text class="hint-mk">·</text><view class="hint-tx"><text class="tiny faint">登录后签发令牌保存在本机，退出登录即清除；公共设备请用后退出。</text></view></view>
      <view class="hint-row"><text class="hint-mk">·</text><view class="hint-tx"><text class="tiny faint">忘记密码可先在电脑端后台改密码，再回来登录。</text></view></view>
    </view>

    <view class="footer"><text>LYANXU · LIANXUE CLOUD MOBILE</text></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { adminLogin, passportLogin, passportConfig } from '@/utils/api.js'
import { toastOk, toStr, toArr, toObj } from '@/utils/format.js'


const form = reactive({ username: '', password: '' })
const loading = ref(false)
const showPwd = ref(false)
/* 双入口：澜枢通行证 / 本站账号。通行证没开就只留本站账号 */
const channel = ref('local')
const pp = reactive({ enabled: false, base: '' })

/* R15：onMounted 回调体结尾不能是 async 调用表达式 */
function loadPassportConfig() {
  loadPassportConfigAsync()
}

async function loadPassportConfigAsync() {
  try {
    const r = await passportConfig()
    pp.enabled = toStr(r['enabled']) == 'true'
    pp.base = toStr(r['base'])
    if (pp.enabled) channel.value = 'passport'
  } catch (e) {
    /* 探活失败就当没开，不影响本站账号登录 */
    pp.enabled = false
  }
}

onMounted(() => {
  loadPassportConfig()
})

function goRegister() {
  uni.navigateTo({ url: '/pages/register/register' })
}

function goWeb() {
  // #ifdef H5
  window.open(location.origin + '/#/login', '_blank')
  // #endif
  // #ifndef H5
  uni.showModal({
    title: '电脑端后台',
    content: '请在浏览器打开后台地址，用同一站长账号登录。',
    showCancel: false,
  })
  // #endif
}

function adminName(r, fallback) {
  const name = toStr(toObj(r['admin'])['username'])
  return name != '' ? name : fallback
}

/* R15：@confirm/@click 事件处理器必须返回 void */
function submit() {
  submitAsync()
}

async function submitAsync() {
  if (!form.username) {
    uni.showToast({ title: channel.value === 'passport' ? '请输入通行证账号' : '请输入站长账号', icon: 'none' })
    return
  }
  if (!form.password) {
    uni.showToast({ title: '请输入密码', icon: 'none' })
    return
  }

  loading.value = true
  try {
    const r = channel.value === 'passport'
      ? await passportLogin(form.username, form.password)
      : await adminLogin(form.username, form.password)
    const apps = toArr(r['apps'])
    if (!apps.length) {
      uni.showModal({
        title: '登录成功',
        content: '该账号下还没有应用。请到「我的 → 新建应用」创建一个，之后才能管理用户、卡密和商品。',
        showCancel: false,
        complete: () => uni.reLaunch({ url: '/pages/index/index' }),
      })
      return
    }
    toastOk('欢迎回来，' + adminName(r, form.username))
    setTimeout(() => uni.reLaunch({ url: '/pages/index/index' }), 450)
  } catch (e) {
    /* 错误提示由 request 统一处理 */
  } finally {
    loading.value = false
  }
}

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.login-page {
  position: relative;
  overflow: hidden;
}

.head {
  position: relative;
  z-index: 2;
  padding: 36rpx 8rpx 30rpx;
}

.brand {
  font-size: 42rpx;
  font-weight: 800;
  letter-spacing: 3rpx;
  line-height: 1.2;
}

.hero-line {
  height: 2rpx;
  background-color: #0eb58a;
  margin: 22rpx 0 16rpx;
}

.ornament {
  position: absolute;
  right: -70rpx;
  top: -100rpx;
  width: 300rpx;
  height: 300rpx;
  color: #131a30;
  opacity: 0.8;
  /* 整体缩小装饰斑，避免压到站长端徽标 */
  transform: scale(0.72);
  transform-origin: top right;

}

/* M3E：右上角糖果色圆斑组（替代原终端风校准环） */
.or-ring {
  position: absolute;
  border-radius: 50%;
  border-width: 0;
  border-style: solid;
  border-color: transparent;
}

.or1 {
  left: 20rpx;
  top: 0;
  width: 260rpx;
  height: 260rpx;
  background-color: #e6dffc;
  border-width: 8rpx;
  border-color: #f2dd4e;
}

.or2 {
  left: 140rpx;
  top: 120rpx;
  width: 110rpx;
  height: 110rpx;
  background-color: #ddf0c8;
}

/* 原雪花臂改为三颗彩色小圆点 */
.or-arm {
  position: absolute;
  width: 30rpx;
  height: 30rpx;
  border-radius: 50%;
  background-color: #7c5cff;
}

.a0 {
  left: 30rpx;
  top: 220rpx;
  background-color: #7c5cff;
}

.a60 {
  left: 240rpx;
  top: 170rpx;
  width: 22rpx;
  height: 22rpx;
  background-color: #3e8e5a;
}

.a120 {
  left: 150rpx;
  top: 252rpx;
  width: 18rpx;
  height: 18rpx;
  background-color: #f2b8a2;
}

.or-core {
  position: absolute;
  left: 112rpx;
  top: 138rpx;
  width: 34rpx;
  height: 34rpx;
  border-radius: 50%;
  background-color: #0eb58a;
  opacity: 0.9;
}

.login-card {
  position: relative;
  z-index: 2;
  padding: 34rpx 28rpx;
}

.pp-tip {
  line-height: 1.7;
  margin-bottom: 20rpx;
  padding-left: 14rpx;
  border-left: 2rpx solid #0eb58a;
}

.seg-anim {
  position: relative;
  overflow: hidden;
}

.seg-label {
  font-size: 24rpx;
}

.seg-anim .seg-item {
  padding-bottom: 4rpx;
}

.seg-bar {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 50%;
  height: 6rpx;
  border-radius: 6rpx;
  background-color: #0eb58a;
  transform: translateX(0);
  transition-property: transform;
  transition-duration: 300ms;
  transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
}

.seg-bar.right {
  transform: translateX(100%);
}

.pwd {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
}

.eye {
  position: absolute;
  right: 22rpx;
  font-size: 24rpx;
  color: #9a9e90;
  padding: 10rpx 4rpx;
}

.hint {
  position: relative;
  z-index: 2;
  padding: 8rpx 10rpx 0;
}

.hint-tx {
  flex: 1;
}

.hint-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  line-height: 1.7;
  margin-top: 6rpx;
}

.hint-mk {
  color: #0eb58a;
  margin-right: 10rpx;
  font-size: 22rpx;
}
</style>
