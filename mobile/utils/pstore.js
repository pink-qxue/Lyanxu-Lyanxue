import { reactive } from 'vue'

const KEY = 'lyx.mobile.platform'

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
 * 平台管理员登录态（与站长登录态完全隔离）
 *
 * 两套令牌互不覆盖：
 *   站长   → lyx.mobile.admin    / request(..., { scope: 'boss' })
 *   平台   → lyx.mobile.platform / request(..., { scope: 'platform' })
 *
 * 后端令牌带 scope 字段，站长令牌调 /platform/api/** 会被拒，
 * 反之亦然，所以这里必须分开存。
 */
export const pstore = reactive({
  token: saved.token || '',
  admin: saved.admin || null,
})

function persist() {
  try {
    uni.setStorageSync(KEY, JSON.stringify({ token: pstore.token, admin: pstore.admin }))
  } catch (e) {}
}

export function isPlatformLogin() {
  return !!pstore.token
}

export function savePlatformAuth({ token, admin } = {}) {
  if (token) pstore.token = token
  if (admin) pstore.admin = admin
  /* 只有「站长账号直连平台」这条路会只给令牌不给资料：
   * 能签发这种令牌的一定是 is_platform 账号，后端把它当 owner，这里先给个兜底，
   * 等平台「我的」页拉到 /platform/api/me 就会被真实资料覆盖。 */
  if (pstore.token && !pstore.admin) pstore.admin = { username: '', nickname: '', role: 'owner' }
  persist()
}

export function patchPlatformAdmin(patch) {
  pstore.admin = { ...(pstore.admin || {}), ...patch }
  persist()
}

export function clearPlatformAuth() {
  pstore.token = ''
  pstore.admin = null
  try {
    uni.removeStorageSync(KEY)
  } catch (e) {}
}

/** 是否 owner（超管）：删站长、删应用、迁移、管平台账号只有 owner 能做 */
export function isOwner() {
  return pstore.admin?.role === 'owner'
}

/** 平台管理员显示名 */
export function platformName() {
  return pstore.admin?.nickname || pstore.admin?.username || ''
}
