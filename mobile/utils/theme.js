/**
 * 主题状态：深色 / 浅色，持久化到本地
 *
 * 用法：
 *   页面根元素绑定 :class="themeCls"（值是 'theme-dark' 或 ''）
 *   全局样式（App.vue）里用 .theme-dark 前缀写深色覆盖
 *   组件内部样式（如 NavRail）在自身根节点绑 themeCls 后写局部覆盖
 *
 * 默认浅色（对照设计稿的浅色工作台），深色可在「我的」页开启。
 */
import { ref, computed, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'

const KEY = 'lyx.mobile.theme'

function readSaved() {
  try {
    const v = uni.getStorageSync(KEY)
    if (v == null || v === '') return false // 未设置过 → 默认浅色
    return v === 'dark'
  } catch (e) {
    return false
  }
}

export const themeDark = ref(readSaved())

export const themeCls = computed(() => {
  return themeDark.value ? 'theme-dark' : ''
})

export function setTheme(dark) {
  themeDark.value = dark
  try {
    uni.setStorageSync(KEY, dark ? 'dark' : 'light')
  } catch (e) {}
}

export function toggleTheme() {
  setTheme(!themeDark.value)
}

/** 主题切换后同步原生导航栏颜色（web/app 都包一层保护，不支持就算了） */
function applyNavBar(dark) {
  try {
    uni.setNavigationBarColor({
      frontColor: dark ? '#ffffff' : '#000000',
      backgroundColor: dark ? '#0b1126' : '#f2f4fa',
    })
  } catch (e) {}
}

/**
 * 把原生导航栏刷成当前主题色
 *
 * 原生导航栏的颜色来自 pages.json 的 globalStyle（写死的浅色），
 * 每次打开新页面都会按那份配置重画，所以只靠 watch 是不够的 —— 一切页就变回浅色。
 * 每个页面进入时调用一次即可。
 */
export function syncNavBar() {
  applyNavBar(themeDark.value)
  /* H5 上 onShow 触发时页面 head 可能刚挂上去，补一帧再刷一次更稳 */
  setTimeout(() => {
    applyNavBar(themeDark.value)
  }, 80)
}

/**
 * 页面级调用：进入页面（含从后台切回）时同步一次导航栏配色
 *
 * 用法：在 <script setup> 里 useNavTheme()，内部已经绑好 onShow。
 */
export function useNavTheme() {
  onShow(() => {
    syncNavBar()
  })
}

watch(themeDark, (v) => {
  applyNavBar(v)
})
