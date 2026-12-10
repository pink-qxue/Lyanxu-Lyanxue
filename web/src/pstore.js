import { reactive } from 'vue'
import { post } from './api.js'

/**
 * 平台后台（最终管理员）的独立状态容器
 *
 * 与站长 store 完全分开：两套令牌各存各的 localStorage 键，
 * 同一浏览器可以同时登录站长后台和平台后台，互不影响。
 */

const TOKEN_KEY = 'lyx.platform.token'
const INTRO_KEY = 'lyx.platform.intro.seen.v1'

export const pstore = reactive({
  token: localStorage.getItem(TOKEN_KEY) || '',
  admin: null,
  ready: false,
})

export async function loadPlatformMe() {
  if (!pstore.token) {
    pstore.ready = true
    return
  }
  const r = await post('/platform/api/me', {})
  if (r.code === '1') pstore.admin = r.admin
  else platformLogout()
  pstore.ready = true
}

export function setPlatformToken(token, admin) {
  pstore.token = token
  pstore.admin = admin
  localStorage.setItem(TOKEN_KEY, token)
}

export function platformLogout() {
  pstore.token = ''
  pstore.admin = null
  localStorage.removeItem(TOKEN_KEY)
}

export const platformIntroSeen = () => {
  try {
    return localStorage.getItem(INTRO_KEY) === '1'
  } catch {
    return true
  }
}

export const markPlatformIntroSeen = () => {
  try {
    localStorage.setItem(INTRO_KEY, '1')
  } catch {
    /* 隐私模式忽略 */
  }
}
