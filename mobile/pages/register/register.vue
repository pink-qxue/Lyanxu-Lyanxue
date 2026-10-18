<template>
  <view class="page">
    <view class="head">
      <view class="brand">注册站长账号</view>
      <view class="tiny mono faint" style="letter-spacing: 2rpx">NEW STATION MASTER</view>
    </view>

    <view class="card">
      <view class="field">
        <view class="label">账号 / USERNAME</view>
        <input class="input" v-model.trim="form.username" placeholder="3~64 位，字母数字下划线" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label">密码 / PASSWORD</view>
        <input class="input" v-model.trim="form.password" password placeholder="至少 6 位" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label">确认密码 / CONFIRM</view>
        <input class="input" v-model.trim="form.confirm" password placeholder="再输入一次密码" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label">邮箱 / EMAIL（选填）</view>
        <input class="input" v-model.trim="form.email" placeholder="用于找回密码" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label">QQ（选填）</view>
        <input class="input" v-model.trim="form.qq" placeholder="方便联系" placeholder-class="placeholder" />
      </view>

      <button class="btn btn-primary btn-block" :class="{ 'btn-disabled': loading }" :disabled="loading" @click="submit">
        {{ loading ? '注册中…' : '注 册' }}
      </button>

      <view class="row" style="margin-top: 26rpx; justify-content: center">
        <text class="small" style="color: #6f7175">已有账号？</text>
        <text class="small" style="color: #ff5a1f; margin-left: 8rpx" @click="back">返回登录</text>
      </view>
    </view>

    <view class="hint">
      <view class="tiny faint">· 注册成功后会自动登录，但账号下还没有应用。</view>
      <view class="tiny faint" style="margin-top: 6rpx">· 到「我的 → 新建应用」创建第一个应用，就能接入 App 了。</view>
    </view>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { adminRegister } from '@/utils/api.js'
import { toastOk } from '@/utils/format.js'

const form = reactive({ username: '', password: '', confirm: '', email: '', qq: '' })
const loading = ref(false)

function back() {
  const pages = getCurrentPages()
  if (pages.length > 1) uni.navigateBack()
  else uni.reLaunch({ url: '/pages/login/login' })
}

function valid() {
  if (!form.username) return '请输入账号'
  if (!/^[\w.@-]{3,64}$/.test(form.username)) return '账号只能包含字母、数字、下划线，3~64 位'
  if (!form.password || form.password.length < 6) return '密码不能少于 6 位'
  if (form.password !== form.confirm) return '两次输入的密码不一致'
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return '邮箱格式不正确'
  return ''
}

async function submit() {
  const err = valid()
  if (err) return uni.showToast({ title: err, icon: 'none' })

  loading.value = true
  try {
    await adminRegister({ username: form.username, password: form.password, email: form.email, qq: form.qq })
    toastOk('注册成功')
    setTimeout(() => uni.switchTab({ url: '/pages/index/index' }), 500)
  } catch (e) {
    /* 提示已统一处理 */
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.head {
  padding: 40rpx 10rpx 32rpx;
}

.brand {
  font-size: 40rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
}

.hint {
  padding: 6rpx 12rpx 0;
  line-height: 1.8;
}
</style>
