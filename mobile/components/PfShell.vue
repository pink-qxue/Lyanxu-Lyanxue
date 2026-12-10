<template>
  <view class="pf">
    <!-- 信号带 -->
    <view class="pf-band"></view>

    <!-- 顶栏：平台后台标识 -->
    <view class="pf-top">
      <view class="pf-mark">
        <text class="pf-sq"></text>
        <text class="pf-mark-txt">PLATFORM</text>
      </view>
      <view class="grow" style="margin-left: 16rpx">
        <view class="pf-title">{{ title }}</view>
        <view class="pf-sub mono">{{ subtitle }}</view>
      </view>
      <view class="pf-role mono" :class="owner ? 'r-owner' : 'r-support'">
        {{ owner ? 'OWNER' : 'SUPPORT' }}
      </view>
    </view>

    <!-- 未登录：引导去平台登录页 -->
    <view class="card" v-if="!logged">
      <view class="label">需要平台账号</view>
      <view class="small muted" style="margin-bottom: 24rpx">
        平台后台用于管理站长与全站应用，需要最终管理员账号登录。站长账号无法进入。
      </view>
      <button class="btn btn-primary btn-block" @click="toLogin">登录平台后台</button>
    </view>

    <slot v-else />

    <view v-if="logged" class="footer">LYANXU · PLATFORM CONSOLE · {{ ver }}</view>
  </view>
</template>

<script setup>
/**
 * 平台后台页面外壳
 *
 * 移动端没有侧边栏，用顶栏 + 底部 tabBar 承担导航；
 * tabBar 是原生的，切页不会重建组件，所以登录态从 pstore 读，
 * 每次 onShow 重新校验一次（令牌可能在别处失效）。
 */
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { pstore, isPlatformLogin, isOwner, platformName, clearPlatformAuth } from '@/utils/pstore.js'
import { platformMe } from '@/utils/platform-api.js'
import { APP } from '@/config.js'

const props = defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
})

const logged = computed(() => isPlatformLogin())
const owner = computed(() => isOwner())
const ver = APP.version || 'v1.3'

onShow(() => {
  if (!isPlatformLogin()) return
  platformMe()
    .then((r) => {
      if (r.admin) pstore.admin = r.admin
    })
    .catch(() => {
      clearPlatformAuth()
    })
})

function toLogin() {
  uni.reLaunch({ url: '/pages/platform/login' })
}
</script>

<style scoped>
.pf {
  min-height: 100vh;
  padding: 0 24rpx 40rpx;
  background-image: linear-gradient(var(--line-3) 1rpx, transparent 1rpx),
    linear-gradient(90deg, var(--line-3) 1rpx, transparent 1rpx);
  background-size: 72rpx 72rpx;
  background-position: -1rpx -1rpx;
}

/* 顶部 3rpx 橙色信号带，与网页端平台外壳一致 */
.pf-band {
  height: 4rpx;
  background: var(--sig);
  margin: 0 -24rpx 22rpx;
}

.pf-top {
  display: flex;
  align-items: center;
  padding-bottom: 20rpx;
  margin-bottom: 20rpx;
  border-bottom: 1rpx solid var(--line-2);
}

.pf-mark {
  display: flex;
  align-items: center;
  height: 52rpx;
  padding: 0 14rpx;
  background: var(--ink);
  flex-shrink: 0;
}

.pf-sq {
  width: 10rpx;
  height: 10rpx;
  background: var(--sig);
  margin-right: 10rpx;
}

.pf-mark-txt {
  color: var(--paper);
  font-family: var(--mono);
  font-size: 19rpx;
  letter-spacing: 2rpx;
}

.pf-title {
  font-size: 30rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
  line-height: 1.25;
}

.pf-sub {
  font-size: 19rpx;
  color: var(--faint);
  letter-spacing: 1.4rpx;
  margin-top: 2rpx;
}

.pf-role {
  font-size: 19rpx;
  letter-spacing: 1.4rpx;
  padding: 4rpx 10rpx;
  border: 1rpx solid var(--line);
  flex-shrink: 0;
}

.pf-role.r-owner {
  border-color: var(--sig-line);
  color: var(--sig);
}

.pf-role.r-support {
  color: var(--muted);
}
</style>
