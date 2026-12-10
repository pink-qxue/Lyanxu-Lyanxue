<template>
  <view class="pfw" :class="themeCls">
    <PfShell :title="title" :subtitle="subtitle">
      <slot />
    </PfShell>

    <!-- 底部导航：平台后台专用（不用原生 tabBar，避免与站长 tabBar 冲突） -->
    <view class="pfnav-hold"></view>
    <view class="pfnav">
      <view
        v-for="t in tabs"
        :key="t.key"
        class="pfnav-item"
        :class="{ on: active === t.key }"
        @click="go(t)"
      >
        <text class="pfnav-idx mono">{{ t.idx }}</text>
        <text class="pfnav-txt">{{ t.label }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { themeCls } from '@/utils/theme.js'
/**
 * 平台后台页面包装：外壳 + 底部导航
 *
 * 移动端平台后台用「自绘底部导航」而不是原生 tabBar：
 * 原生 tabBar 全局只有一份，站长后台已经占了 5 个位置，
 * 两套身份共用一份 tabBar 会互相干扰，因此平台侧自己画。
 */
import PfShell from '@/components/PfShell.vue'

defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  active: { type: String, default: '' },
})

const tabs = [
  { key: 'home', idx: '01', label: '概览', url: '/pages/platform/home' },
  { key: 'bosses', idx: '02', label: '站长', url: '/pages/platform/bosses' },
  { key: 'apps', idx: '03', label: '应用', url: '/pages/platform/apps' },
  { key: 'square', idx: '04', label: '社区', url: '/pages/platform/square' },
  { key: 'me', idx: '05', label: '我的', url: '/pages/platform/me' },
]

function go(t) {
  uni.redirectTo({ url: t.url })
}
</script>

<style scoped>
.pfw {
  min-height: 100vh;
}

.pfnav-hold {
  height: 120rpx;
}

.pfnav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  /* 宽屏自适应：随页面限宽居中（H5 maxWidth 480） */
  margin: 0 auto;
  max-width: 480px;
  z-index: 700;
  display: flex;
  height: 106rpx;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--paper-2);
  border-top: 1rpx solid var(--line-2);
}

/* 顶边一条橙色刻度，和网页端侧栏信号带呼应 */
.pfnav::before {
  content: '';
  position: absolute;
  left: 0;
  top: -1rpx;
  width: 60rpx;
  height: 2rpx;
  background: var(--sig);
}

.pfnav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  position: relative;
}

.pfnav-idx {
  font-size: 16rpx;
  color: var(--faint);
  letter-spacing: 1rpx;
  line-height: 1;
}

.pfnav-txt {
  font-size: 22rpx;
  color: var(--muted);
  line-height: 1.2;
}

.pfnav-item.on .pfnav-idx {
  color: var(--sig);
}

.pfnav-item.on .pfnav-txt {
  color: var(--ink);
  font-weight: 600;
}

.pfnav-item.on::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 8rpx;
  margin-left: -14rpx;
  width: 28rpx;
  height: 3rpx;
  background: var(--sig);
}
</style>
