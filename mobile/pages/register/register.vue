<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page">    <view class="head">
      <view class="row between">
        <view>
          <view class="brand"><text>注册站长账号</text></view>
          <view class="tiny mono faint" style="letter-spacing: 2rpx"><text>NEW STATION MASTER</text></view>
        </view>
        <view class="badge badge-accent"><text>开通管理端</text></view>
      </view>
      <view class="hero-line"></view>
    </view>

    <view class="card">
      <view class="field">
        <view class="label"><text>账号 / USERNAME</text></view>
        <input class="input" v-model="form.username" placeholder="3~64 位，字母数字下划线" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label"><text>密码 / PASSWORD</text></view>
        <input class="input" v-model="form.password" password placeholder="至少 6 位" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label"><text>确认密码 / CONFIRM</text></view>
        <input class="input" v-model="form.confirm" password placeholder="再输入一次密码" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label"><text>邮箱 / EMAIL（选填）</text></view>
        <input class="input" v-model="form.email" placeholder="用于找回密码" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label"><text>QQ（选填）</text></view>
        <input class="input" v-model="form.qq" placeholder="方便联系" placeholder-class="placeholder" />
      </view>

      <button class="btn btn-primary btn-block" :class="{ 'btn-disabled': loading }" :disabled="loading" @click="submit">
        {{ loading ? '注册中…' : '注 册' }}
      </button>

      <view class="row" style="margin-top: 26rpx; justify-content: center">
        <text class="small" style="color: #6b6f62">已有账号？</text>
        <text class="small" style="color: #0eb58a; margin-left: 8rpx" @click="back">返回登录</text>
      </view>
    </view>

    <view class="hint">
      <view class="tiny faint"><text>· 注册成功后会自动登录，但账号下还没有应用。</text></view>
      <view class="tiny faint" style="margin-top: 6rpx"><text>· 到「我的 → 新建应用」创建第一个应用，就能接入 App 了。</text></view>
    </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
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
  if (form.email != '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return '邮箱格式不正确'
  return ''
}

/* R15：@click 事件处理器必须返回 void */
function submit() {
  submitAsync()
}

async function submitAsync() {
  const err = valid()
  if (err != '') {
    uni.showToast({ title: err, icon: 'none' })
    return
  }

  loading.value = true
  try {
    await adminRegister(form.username, form.password, form.email, form.qq)
    toastOk('注册成功')
    setTimeout(() => uni.reLaunch({ url: '/pages/index/index' }), 500)
  } catch (e) {
    /* 提示已统一处理 */
  } finally {
    loading.value = false
  }
}

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.head {
  padding: 46rpx 10rpx 34rpx;
}

.brand {
  font-size: 46rpx;
  font-weight: 800;
  letter-spacing: 3rpx;
  line-height: 1.2;
}

.hero-line {
  height: 2rpx;
  background-color: #0eb58a;
  margin: 22rpx 0 0;
}

.hint {
  padding: 6rpx 12rpx 0;
  line-height: 1.8;
}
</style>
