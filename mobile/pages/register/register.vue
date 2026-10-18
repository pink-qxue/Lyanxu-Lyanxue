<template>
  <view class="page">
    <view class="head">
      <view class="brand">创建账号</view>
      <view class="tiny mono faint" style="letter-spacing: 2rpx">NEW IDENTIFICATION</view>
    </view>

    <view class="card">
      <view class="field">
        <view class="label">账号 / USER</view>
        <input class="input" v-model.trim="form.user" placeholder="2-64 位，字母数字中文" placeholder-class="placeholder" />
      </view>

      <view class="field">
        <view class="label">密码 / PASS</view>
        <input class="input" v-model.trim="form.pass" password placeholder="至少 6 位" placeholder-class="placeholder" />
      </view>

      <view class="field">
        <view class="label">确认密码</view>
        <input class="input" v-model.trim="form.pass2" password placeholder="再输入一次密码" placeholder-class="placeholder" />
      </view>

      <view class="field">
        <view class="label">昵称（可选）</view>
        <input class="input" v-model.trim="form.name" placeholder="不填则使用账号名" placeholder-class="placeholder" />
      </view>

      <view class="field">
        <view class="label">邮箱（可选，找回密码用）</view>
        <input class="input" v-model.trim="form.email" placeholder="name@example.com" placeholder-class="placeholder" />
      </view>

      <view class="field">
        <view class="label">邮箱验证码（站长开启验证时必填）</view>
        <view class="row" style="gap: 16rpx">
          <input class="input grow" v-model.trim="form.code" placeholder="6 位数字" placeholder-class="placeholder" />
          <button class="btn btn-sm" style="width: 210rpx" :class="{ 'btn-disabled': counting || sending }" :disabled="counting || sending" @click="sendCode">
            {{ counting ? countdown + 's' : sending ? '发送中' : '获取验证码' }}
          </button>
        </view>
      </view>

      <button class="btn btn-primary btn-block" :class="{ 'btn-disabled': loading }" :disabled="loading" @click="submit">
        {{ loading ? '提交中…' : '注 册' }}
      </button>

      <view class="row" style="margin-top: 26rpx; justify-content: center">
        <text class="small" style="color: #6f7175" @click="back">已有账号？返回登录</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, onUnmounted } from 'vue'
import { request } from '@/utils/request.js'
import { toastOk, alert } from '@/utils/format.js'

const form = reactive({ user: '', pass: '', pass2: '', name: '', email: '', code: '' })
const loading = ref(false)
const sending = ref(false)
const counting = ref(false)
const countdown = ref(60)
let timer = null

function back() {
  const pages = getCurrentPages()
  if (pages.length > 1) uni.navigateBack()
  else uni.redirectTo({ url: '/pages/login/login' })
}

async function sendCode() {
  if (!form.email) return uni.showToast({ title: '请先填写邮箱', icon: 'none' })
  sending.value = true
  try {
    await request('/api/user_obtain_code', { email: form.email }, { auth: false })
    toastOk('验证码已发送')
    counting.value = true
    countdown.value = 60
    timer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) {
        clearInterval(timer)
        timer = null
        counting.value = false
      }
    }, 1000)
  } catch (e) {
  } finally {
    sending.value = false
  }
}

async function submit() {
  if (!form.user) return uni.showToast({ title: '请输入账号', icon: 'none' })
  if (form.pass.length < 6) return uni.showToast({ title: '密码不能少于 6 位', icon: 'none' })
  if (form.pass !== form.pass2) return uni.showToast({ title: '两次密码不一致', icon: 'none' })

  loading.value = true
  try {
    const payload = { user: form.user, pass: form.pass }
    if (form.name) payload.name = form.name
    if (form.email) payload.email = form.email
    if (form.code) payload.code = form.code

    await request('/api/user_api_register', payload, { auth: false, loading: true, loadingText: '注册中' })
    await alert('注册成功，请使用该账号登录。', '完成')
    uni.redirectTo({ url: '/pages/login/login' })
  } catch (e) {
  } finally {
    loading.value = false
  }
}

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.head {
  padding: 50rpx 10rpx 36rpx;
}

.brand {
  font-size: 42rpx;
  font-weight: 700;
  letter-spacing: 3rpx;
}
</style>
