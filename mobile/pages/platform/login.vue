<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page pl">    <view class="pl-band"></view>

    <view class="pl-head">
      <view class="pl-mark">
        <text class="pl-sq"></text>
        <text class="pl-mark-txt">PLATFORM CONSOLE</text>
      </view>
      <view class="pl-title"><text>平台后台</text></view>
      <view class="pl-desc small muted"><text>最终管理员入口 · 管理站长与全站应用</text></view>
    </view>

    <view class="card">
      <view class="field">
        <view class="label"><text>账号 / ACCOUNT</text></view>
        <input class="input" v-model="form.username" placeholder="platform" placeholder-class="placeholder" />
      </view>
      <view class="field" style="margin-bottom: 12rpx">
        <view class="label"><text>密码 / PASSWORD</text></view>
        <input
          class="input"
          v-model="form.password"
          password
          placeholder="••••••"
          placeholder-class="placeholder"
          @confirm="submit"
        />
      </view>

      <button class="btn btn-primary btn-block" :class="{ 'btn-disabled': busy }" :disabled="busy" @click="submit">
        {{ busy ? '登录中…' : '进入平台后台' }}
      </button>
    </view>

    <view class="pl-foot">
      <text class="small muted">站长入口 </text>
      <text class="small mono link" @click="toBoss">/login</text>
    </view>

    <view class="footer"><text>初始账号 platform / platform123 · 上线后请立即修改</text></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { themeCls } from '@/utils/theme.js'
/**
 * 平台后台登录
 *
 * 与站长登录完全独立：令牌存 lyx.mobile.platform，scope=platform。
 * 登录成功后 reLaunch 到平台概览（tabBar 页）。
 */

import { platformLogin } from '@/utils/platform-api.js'
import { toast } from '@/utils/format.js'

const busy = ref(false)
const form = reactive({ username: '', password: '' })

async function submit() {
  if (busy.value) return
  if (!form.username || !form.password) return toast('请输入账号与密码')
  busy.value = true
  try {
    await platformLogin(form.username.trim(), form.password)
    uni.reLaunch({ url: '/pages/platform/home' })
  } catch (e) {
    // 错误提示已由 request 统一弹出
  } finally {
    busy.value = false
  }
}

function toBoss() {
  uni.reLaunch({ url: '/pages/login/login' })
}
</script>

<style>
.pl {
  padding-top: 0;
}

.pl-band {
  height: 4rpx;
  background-color: #0eb58a;
  margin: 0 -24rpx 40rpx;
}

.pl-head {
  margin-bottom: 32rpx;
}

.pl-mark {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 48rpx;
  padding: 0 14rpx;
  background-color: #131a30;
  margin-bottom: 20rpx;
}

.pl-sq {
  width: 10rpx;
  height: 10rpx;
  background-color: #0eb58a;
  margin-right: 10rpx;
}

.pl-mark-txt {
  color: #e7ebf4;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  font-size: 18rpx;
  letter-spacing: 2rpx;
}

.pl-title {
  font-size: 52rpx;
  font-weight: 800;
  letter-spacing: 4rpx;
  line-height: 1.2;
}

.pl-desc {
  margin-top: 10rpx;
  letter-spacing: 0.5rpx;
}

.pl-foot {
  margin-top: 26rpx;
  text-align: center;
}

.link {
  color: #0eb58a;
  border-bottom: 1rpx solid rgba(14, 181, 138, 0.4);
}
</style>
