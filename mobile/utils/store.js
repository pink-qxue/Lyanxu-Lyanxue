import { reactive } from 'vue'
import { APP } from '@/config.js'

const KEY = 'lyx.mobile.admin'

function read() {
  try {
    const v = uni.getStorageSync(KEY)
    if (!v) return null
    return typeof v === 'string' ? JSON.parse(v) : v
  } catch (e) {
    return null
  }
}

const saved = read() || {}

/**
 * 全局登录态（站长）
 *
 * token   登录后下发的 Bearer 令牌，所有管理接口靠它鉴权
 * admin   { id, username, email, qq, vip, viptime, created }
 * apps    当前站长名下的应用列表 [{ appid, name, secret, ... }]
 * appid   当前正在操作的应用
 *
 * 注意：这里不存密码。密码只在登录那一次请求里用，令牌过期就重新登录。
 */
export const store = reactive({
  token: saved.token || '',
  admin: saved.admin || null,
  apps: Array.isArray(saved.apps) ? saved.apps : [],
  appid: saved.appid || '',
})

function persist() {
  try {
    uni.setStorageSync(
      KEY,
      JSON.stringify({ token: store.token, admin: store.admin, apps: store.apps, appid: store.appid }),
    )
  } catch (e) {}
}

/**
 * 校正 appid：
 * - 没有应用列表时一律清空（否则会残留上一个账号的 appid，请求打到别人的应用上）
 * - 当前 appid 不在列表里时回落到第一个
 * - 列表为空但 config 里写了默认 appid 才兜底
 */
function syncAppid() {
  const apps = Array.isArray(store.apps) ? store.apps : []
  if (!apps.length) {
    store.appid = APP.appid || ''
    return
  }
  if (!apps.some((a) => a && a.appid === store.appid)) {
    store.appid = apps[0]?.appid || APP.appid || ''
  }
}

export function isLogin() {
  return !!store.token
}

/** 登录/注册成功后写入 */
export function saveAuth({ token, admin, apps } = {}) {
  if (token) store.token = token
  if (admin) store.admin = admin
  if (Array.isArray(apps)) store.apps = apps
  syncAppid()
  persist()
}

/** 仅刷新资料（改密码/改邮箱后） */
export function patchAdmin(patch) {
  store.admin = { ...(store.admin || {}), ...patch }
  persist()
}

export function setAppid(appid) {
  store.appid = appid || ''
  persist()
}

export function setApps(apps) {
  store.apps = Array.isArray(apps) ? apps : []
  syncAppid()
  persist()
}

export function clearAuth() {
  store.token = ''
  store.admin = null
  store.apps = []
  store.appid = ''
  try {
    uni.removeStorageSync(KEY)
  } catch (e) {}
}

/** 当前应用对象 */
export function currentApp() {
  return store.apps.find((a) => a.appid === store.appid) || null
}

/**
 * 该站长账号是否同时是平台管理员
 *
 * 后端 /admin/api/me 的 admin.is_platform 是字符串 'true'/'false'，
 * 只有 is_platform=1 的站长账号（默认是 admin）才看得到平台后台入口。
 */
export function isPlatformAdmin() {
  const a = store.admin
  if (a == null) return false
  return String(a['is_platform'] || '') === 'true'
}

/** 当前应用显示名 */
export function currentAppName() {
  return currentApp()?.name || store.appid || '未选择应用'
}
