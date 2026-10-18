<template>
  <view class="page">
    <view class="head">
      <view class="row between">
        <view>
          <view class="brand">澜枢 · 涟雪云</view>
          <view class="tiny mono faint" style="letter-spacing: 2rpx">STATION MASTER TERMINAL</view>
        </view>
        <view class="badge badge-accent">站长端</view>
      </view>
      <view class="hero-line"></view>
      <view class="tiny faint">用站长账号登录，进入手机管理台</view>
    </view>

    <view class="card">
      <view class="field">
        <view class="label">站长账号 / ACCOUNT</view>
        <input
          class="input"
          v-model.trim="form.username"
          placeholder="请输入站长账号"
          placeholder-class="placeholder"
          :adjust-position="true"
        />
      </view>
      <view class="field">
        <view class="label">密码 / PASSWORD</view>
        <view class="pwd">
          <input
            class="input grow"
            v-model.trim="form.password"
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
        <text class="small" style="color: #6f7175" @click="goRegister">没有站长账号？注册</text>
        <text class="small" style="color: #ff5a1f" @click="goWeb">用电脑端后台 ›</text>
      </view>
    </view>

    <view class="hint">
      <view class="tiny faint">· 这里登录的是<b>站长账号</b>（管理端），不是终端用户的账号。</view>
      <view class="tiny faint" style="margin-top: 8rpx">· 登录后签发令牌保存在本机，退出登录即清除；公共设备请用后退出。</view>
      <view class="tiny faint" style="margin-top: 8rpx">· 忘记密码可先在电脑端后台改密码，再回来登录。</view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { adminLogin } from '@/utils/api.js'
import { toastOk } from '@/utils/format.js'

const form = reactive({ username: '', password: '' })
const loading = ref(false)
const showPwd = ref(false)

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

async function submit() {
  if (!form.username) return uni.showToast({ title: '请输入站长账号', icon: 'none' })
  if (!form.password) return uni.showToast({ title: '请输入密码', icon: 'none' })

  loading.value = true
  try {
    const r = await adminLogin(form.username, form.password)
    const apps = r.apps || []
    if (!apps.length) {
      uni.showModal({
        title: '登录成功',
        content: '该账号下还没有应用。请到「我的 → 新建应用」创建一个，之后才能管理用户、卡密和商品。',
        showCancel: false,
        complete: () => uni.switchTab({ url: '/pages/index/index' }),
      })
      return
    }
    toastOk('欢迎回来，' + (r.admin?.username || form.username))
    setTimeout(() => uni.switchTab({ url: '/pages/index/index' }), 450)
  } catch (e) {
    /* 错误提示由 request 统一处理 */
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.head {
  padding: 54rpx 10rpx 40rpx;
}

.brand {
  font-size: 44rpx;
  font-weight: 700;
  letter-spacing: 3rpx;
}

.hero-line {
  height: 2rpx;
  background: linear-gradient(90deg, #ff5a1f 0%, #ff5a1f 16%, #e3e0d7 16%, #e3e0d7 100%);
  margin: 22rpx 0 16rpx;
}

.pwd {
  position: relative;
  display: flex;
  align-items: center;
}

.eye {
  position: absolute;
  right: 22rpx;
  font-size: 24rpx;
  color: #9b9d9f;
}

.hint {
  padding: 10rpx 12rpx 0;
  line-height: 1.8;
}
</style>
