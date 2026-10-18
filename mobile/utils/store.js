import { reactive } from 'vue'

const KEY = 'lyx.mobile.profile'

function read() {
  try {
    const v = uni.getStorageSync(KEY)
    return v ? JSON.parse(v) : null
  } catch (e) {
    return null
  }
}

/**
 * 全局登录态
 * profile = { username, pass, name, coin, vip, viptime, email, qq, autograph, sign }
 * 原版接口没有 token，每次请求都要带账号密码，所以密码必须存在本地。
 */
export const store = reactive({
  profile: read(),
})

export function isLogin() {
  return !!(store.profile && store.profile.username && store.profile.pass)
}

export function saveProfile(patch) {
  const next = { ...(store.profile || {}), ...patch }
  store.profile = next
  uni.setStorageSync(KEY, JSON.stringify(next))
  return next
}

export function clearProfile() {
  store.profile = null
  try {
    uni.removeStorageSync(KEY)
  } catch (e) {}
}

/** 金币等字段在别处变了，只更新不覆盖密码 */
export function patchProfile(patch) {
  if (!store.profile) return
  saveProfile(patch)
}
