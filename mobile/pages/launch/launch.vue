<template>
  <page-meta :navigation-style="navStyle" background-color="#f2f4fa" />
  <Intro :total="total" :short="short" :ver="ver" @done="finish" />
</template>

<script setup>
/**
 * 启动页 / LAUNCH
 * ------------------------------------------------------------------
 * 这是 App 的第一个页面（pages 数组第一项），职责只有一件事：
 * 全屏播完开场动画，然后进首页。
 *
 * 为什么单独做一个页面，而不是塞在 App.vue 里：
 *   1. uni-app 规范要求 App.vue 的 <template> 里不能写内容，写了不保证渲染；
 *   2. 用 page-meta 可以把原生导航栏立即隐藏，保证第一帧就是纯净的全屏动画。
 * ------------------------------------------------------------------
 */
import { onHide, onLoad, onUnload } from '@dcloudio/uni-app'
import { ref } from 'vue'
import manifest from '@/manifest.json'

/** 页面级隐藏原生导航栏（page-meta 比 navigationStyle 更早生效） */
const navStyle = ref('custom')

const ver = manifest.versionName || '1.0.0'
const total = ref(15000)
const short = ref(false)

const INTRO_KEY = 'lyx.intro.seen.v1'

/** 首页路径（tabBar 页） */
const HOME = '/pages/index/index'

let finished = false

function finish() {
  if (finished) return
  finished = true
  uni.reLaunch({
    url: HOME,
    fail: () => uni.reLaunch({ url: HOME }),
  })
}

onLoad(() => {
  let seen = false
  try {
    seen = !!uni.getStorageSync(INTRO_KEY)
  } catch (e) {}

  short.value = seen
  total.value = seen ? 2600 : 15000

  try {
    if (!seen) uni.setStorageSync(INTRO_KEY, String(Date.now()))
  } catch (e) {}

  // 兜底：动画组件万一没触发 done，也不能卡在启动页
  setTimeout(finish, total.value + 2500)
})

/** 退到后台再回来，不重播（直接进首页） */
onHide(() => {
  if (!finished) finish()
})

onUnload(() => {
  finished = true
})
</script>

<style>
page {
  background: #f2f4fa;
}
</style>
