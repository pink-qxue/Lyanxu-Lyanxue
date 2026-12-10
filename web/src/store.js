import { reactive } from 'vue'
import { post } from './api.js'
import { setPlatformToken, platformLogout } from './pstore.js'

export const store = reactive({
  token: localStorage.getItem('token') || '',
  admin: null,
  apps: [],
  appid: localStorage.getItem('appid') || '',
  ready: false,
})

/* 平台管理员权限：把登录时拿到的平台令牌交给 pstore，网页端就能直接进平台后台 */
function applyPlatformToken(r) {
  if (r?.platform_token) setPlatformToken(r.platform_token, null)
}

export const currentApp = () => store.apps.find((a) => a.appid === store.appid) || null

export async function loadMe() {
  if (!store.token) {
    store.ready = true
    return
  }
  const r = await post('/admin/api/me', {})
  if (r.code === '1') {
    store.admin = r.admin
    store.apps = r.apps || []
    applyPlatformToken(r)
    if (!store.apps.find((a) => a.appid === store.appid)) {
      store.appid = store.apps[0]?.appid || ''
      localStorage.setItem('appid', store.appid)
    }
  } else {
    logout()
  }
  store.ready = true
}

export function setToken(token, admin, apps, platformToken) {
  store.token = token
  store.admin = admin
  store.apps = apps || []
  localStorage.setItem('token', token)
  if (platformToken) setPlatformToken(platformToken, null)
  if (!store.apps.find((a) => a.appid === store.appid)) {
    store.appid = store.apps[0]?.appid || ''
    localStorage.setItem('appid', store.appid)
  }
}

export function setApp(appid) {
  store.appid = appid
  localStorage.setItem('appid', appid)
}

export function logout() {
  store.token = ''
  store.admin = null
  store.apps = []
  localStorage.removeItem('token')
  /* 平台令牌只在「平台管理员是当前站长账号」时由登录换取，退出时一并清掉 */
  platformLogout()
}

/* 当前登录人是否平台管理员（能管站长社区、能进平台后台） */
export const isPlatformAdmin = () => store.admin?.is_platform === 'true'
