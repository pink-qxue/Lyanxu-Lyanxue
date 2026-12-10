<template>
  <!-- 底部横向导航：半透明白胶囊 dock，选中项绿色胶囊（切页时滑动过去） -->
  <view class="rail" :class="themeCls">
    <view class="rail-in">
      <!-- 滑动指示器：一个绿色胶囊，跟着选中项左右移动 -->
      <view class="rail-pill" :class="{ anim: ready }" :style="{ left: pillLeft }"></view>
      <view
        v-for="(item, i) in items"
        :key="i"
        class="rail-item"
        :class="{ on: active === i }"
        hover-class="rail-hov"
        @click="go(i, item.url)"
      >
      <!-- 图标：uvue 不支持 svg，用几何 view 拼绘 -->
      <view class="ic">
        <!-- 概览：2x2 四方块 -->
        <template v-if="item.icon === 'grid'">
          <view class="g sq a"></view>
          <view class="g sq b"></view>
          <view class="g sq c"></view>
          <view class="g sq d"></view>
        </template>
        <!-- 用户：圆头 + 圆角肩 -->
        <template v-if="item.icon === 'user'">
          <view class="g head"></view>
          <view class="g body"></view>
        </template>
        <!-- 卡密：外框 + 中断横线（票券） -->
        <template v-if="item.icon === 'key'">
          <view class="g frame"></view>
          <view class="g bar l"></view>
          <view class="g bar r"></view>
        </template>
        <!-- 商品：外框 + 顶部提手 -->
        <template v-if="item.icon === 'goods'">
          <view class="g frame"></view>
          <view class="g handle"></view>
        </template>
        <!-- 我的：描边人形 + 胸口圆点（与全站描边风统一） -->
        <template v-if="item.icon === 'me'">
          <view class="g head"></view>
          <view class="g body"></view>
          <view class="g dotc"></view>
        </template>
      </view>

      <text class="rail-txt">{{ item.name }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { themeCls } from '@/utils/theme.js'

const props = defineProps({
  current: {
    type: String,
    default: '',
  },
})

const items = [
  { url: '/pages/index/index', name: '概览', icon: 'grid' },
  { url: '/pages/users/list', name: '用户', icon: 'user' },
  { url: '/pages/redeem/list', name: '卡密', icon: 'key' },
  { url: '/pages/shop/list', name: '商品', icon: 'goods' },
  { url: '/pages/mine/mine', name: '我的', icon: 'me' },
]

/** 当前选中下标：由 current 推导，点击时先改它让胶囊滑过去，再跳页 */
function indexOf( url) {
  for (let i = 0; i < items.length; i++) {
    if (items[i].url === url) return i
  }
  return 0
}

const active = ref(indexOf(props.current))
/** 首帧先不开启过渡，否则页面一进来胶囊会从最左边滑一下 */
const ready = ref(false)
const pillLeft = computed(() => active.value * 20 + '%')

watch(
  () => props.current,
  (v) => {
    active.value = indexOf(v)
  },
)

setTimeout(() => {
  ready.value = true
}, 60)

function go( i, url) {
  if (i === active.value) return
  /* 1) 胶囊滑到目标位置  2) 动画走完再切页，否则页面一 reLaunch 动画就被掐断 */
  active.value = i
  setTimeout(() => {
    uni.reLaunch({ url })
  }, 200)
}
</script>

<style>
/* M3E：底部横向 dock，半透明白 + 柔和阴影，选中项橙色胶囊 */
.rail {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 24rpx;
  /* 宽屏自适应：窄屏两侧留 24rpx，宽屏随页面限宽居中 */
  margin: 0 auto;
  width: calc(100% - 48rpx);
  max-width: 456px;
  height: 118rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 0 10rpx;
  background-color: rgba(255, 255, 255, 0.78);
  border-radius: 999rpx;
  box-shadow: 0 8rpx 28rpx rgba(19, 26, 48, 0.12);
  z-index: 999;
}

.rail-item {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 94rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 999rpx;
}

/* 导航内层：给滑动胶囊一个定位参照，宽度扣掉两侧 10rpx padding */
.rail-in {
  position: relative;
  flex: 1;
  height: 94rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
}

/* 选中指示器：绿色胶囊，切页时在 5 个格子间平移 */
.rail-pill {
  position: absolute;
  top: 0;
  left: 0;
  width: 20%;
  height: 94rpx;
  border-radius: 999rpx;
  background-color: #2bd9a6;
  box-shadow: 0 4rpx 12rpx rgba(43, 217, 166, 0.35);
}

/* 只有 ready 之后才开过渡，首帧不闪 */
.rail-pill.anim {
  transition-property: left;
  transition-duration: 260ms;
  transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
}

.rail-hov {
  background-color: rgba(19, 26, 48, 0.07);
}

.rail-txt {
  font-size: 20rpx;
  color: #a5a49a;
  letter-spacing: 1rpx;
  margin-top: 6rpx;
  transition-property: color;
  transition-duration: 220ms;
  transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
}

.rail-item.on .rail-txt {
  color: #0b1126;
  font-weight: 600;
}

/* ===== 图标几何（描边风；选中换白） ===== */
.ic {
  position: relative;
  width: 40rpx;
  height: 40rpx;
}

.g {
  position: absolute;
  border-width: 2rpx;
  border-style: solid;
  border-color: #a5a49a;
  background-color: transparent;
  transition-property: border-color, background-color;
  transition-duration: 220ms;
  transition-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
}

.rail-item.on .g {
  border-color: #0b1126;
}

/* 概览：四方块 */
.g.sq {
  width: 14rpx;
  height: 14rpx;
}

.g.sq.a { left: 2rpx; top: 2rpx; }
.g.sq.b { right: 2rpx; top: 2rpx; }
.g.sq.c { left: 2rpx; bottom: 2rpx; }
.g.sq.d { right: 2rpx; bottom: 2rpx; }

/* 头像类：圆头 + 肩 */
.g.head {
  left: 12rpx;
  top: 2rpx;
  width: 16rpx;
  height: 16rpx;
  border-radius: 8rpx;
}

.g.body {
  left: 6rpx;
  bottom: 2rpx;
  width: 28rpx;
  height: 14rpx;
  border-top-left-radius: 12rpx;
  border-top-right-radius: 12rpx;
  border-bottom-width: 0;
}

/* 我的：胸口圆点 */
.g.dotc {
  left: 17rpx;
  bottom: 7rpx;
  width: 6rpx;
  height: 6rpx;
  border-radius: 999rpx;
  border-width: 0;
  background-color: #a5a49a;
}

.rail-item.on .g.dotc {
  background-color: #0b1126;
}

/* 票券（卡密） */
.g.frame {
  left: 2rpx;
  top: 8rpx;
  width: 36rpx;
  height: 24rpx;
}

.g.bar {
  top: 19rpx;
  height: 2rpx;
  border-width: 0;
  background-color: #a5a49a;
}

.g.bar.l { left: 6rpx; width: 10rpx; }
.g.bar.r { right: 6rpx; width: 10rpx; }

.rail-item.on .g.bar {
  background-color: #0b1126;
}

/* 商品：外框 + 提手 */
.g.handle {
  left: 12rpx;
  top: 2rpx;
  width: 16rpx;
  height: 10rpx;
  border-bottom-width: 0;
  border-top-left-radius: 8rpx;
  border-top-right-radius: 8rpx;
}

/* 深色主题 */
.theme-dark {
  background-color: rgba(15, 22, 46, 0.8);
}

.theme-dark .rail-txt {
  color: #7c86ad;
}

.theme-dark .g {
  border-color: #7c86ad;
}

.theme-dark .g.bar {
  background-color: #7c86ad;
}

.theme-dark .g.dotc {
  background-color: #7c86ad;
}
</style>