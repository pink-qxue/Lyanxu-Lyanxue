<template>
  <view class="page">
    <view class="head">
      <view class="brand">澜枢 · 涟雪云</view>
      <view class="tiny mono faint" style="letter-spacing: 2rpx">ACCESS TERMINAL</view>
    </view>

    <view class="card">
      <view class="field">
        <view class="label">账号 / USER</view>
        <input class="input" v-model.trim="form.user" placeholder="请输入账号" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label">密码 / PASS</view>
        <view class="pwd">
          <input
            class="input grow"
            v-model.trim="form.pass"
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
        <text class="small" style="color: #6f7175" @click="goRegister">还没有账号？注册</text>
        <text class="small" style="color: #ff5a1f" @click="resetPwd">忘记密码</text>
      </view>
    </view>

    <view class="hint">
      <view class="tiny faint">登录后账号密码会保存在本机，用于后续接口鉴权（服务端无 token 机制）。</view>
      <view class="tiny faint" style="margin-top: 8rpx">如在公共设备使用，请在使用后退出登录。</view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { login } from '@/utils/api.js'
import { request } from '@/utils/request.js'
import { toastOk, alert } from '@/utils/format.js'

const form = reactive({ user: '', pass: '' })
const loading = ref(false)
const showPwd = ref(false)

function goRegister() {
  uni.navigateTo({ url: '/pages/register/register' })
}

async function submit() {
  if (!form.user) return uni.showToast({ title: '请输入账号', icon: 'none' })
  if (!form.pass) return uni.showToast({ title: '请输入密码', icon: 'none' })
  loading.value = true
  try {
    const r = await login(form.user, form.pass)
    toastOk('欢迎回来，' + (r.name || form.user))
    setTimeout(() => {
      uni.switchTab({ url: '/pages/index/index' })
    }, 500)
  } catch (e) {
    /* 错误提示已在 request 中统一处理 */
  } finally {
    loading.value = false
  }
}

function resetPwd() {
  uni.showModal({
    title: '找回密码',
    editable: true,
    placeholderText: '请输入注册邮箱',
    success: async (r) => {
      if (!r.confirm || !r.content) return
      try {
        await request('/api/user_retrieve_email', { email: r.content.trim() }, { auth: false, loading: true, loadingText: '发送中' })
        await alert('新密码已发送到该邮箱，请查收后登录并修改密码。', '发送成功')
      } catch (e) {}
    },
  })
}
</script>

<style scoped>
.head {
  padding: 60rpx 10rpx 44rpx;
}

.brand {
  font-size: 44rpx;
  font-weight: 700;
  letter-spacing: 3rpx;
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
  padding: 10rpx 12rpx;
  line-height: 1.7;
}
</style>
