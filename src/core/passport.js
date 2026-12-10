/**
 * 澜枢通行证（Lyanxu Passport）客户端
 *
 * 只服务于「站长登录」这一层身份：
 *   终端用户（app_users）属于各站长的 C 端，平台管理员（platform_admins）属于内部运营，
 *   两者都继续走本地账号，不接通行证。
 *
 * 约定（见《澜枢登录 · 通行证接入指南》v1.0）：
 *   POST /passport/login           { username, password } → { token, user:{username,uid} }
 *   GET  /passport/verify?token=   → { valid:true, user } | { valid:false }
 *   GET  /passport/health          → { ok, service, db }
 *
 * 密码只在这里出现一次，转手即丢，不落库、不打日志。
 */
import config from '../config.js'

/** 去掉尾部斜杠；空字符串代表未配置（通行证登录入口整体关闭） */
export const passportBase = () => String(config.passport.base || '').trim().replace(/\/+$/, '')

export const passportEnabled = () => !!passportBase()

/** token → { until, valid, user }，避免每个请求都打一次通行证服务 */
const verifyCache = new Map()

/** 通行证 UID：U + 8 位，统一大写后比较，避免大小写造成重复档案 */
export function normalizeUid(value) {
  const uid = String(value || '').trim().toUpperCase()
  return /^U[0-9A-Z]{4,16}$/.test(uid) ? uid : ''
}

/** 拿通行证里的用户名做本地账号名时，套一层本站的账号规则 */
export function toLocalUsername(value) {
  const raw = String(value || '').trim()
  if (/^[\w.@-]{3,64}$/.test(raw)) return raw
  const cleaned = raw.replace(/[^\w.@-]/g, '_').slice(0, 56)
  return /^[\w.@-]{3,}$/.test(cleaned) ? cleaned : ''
}

async function callPassport(path, { method = 'GET', body } = {}) {
  const base = passportBase()
  if (!base) throw new Error('未配置澜枢通行证服务地址')
  // 服务器上用 undici 内建的 fetch，Node 18 以下没有，报错要说清楚而不是「连不上」
  if (typeof fetch !== 'function') throw new Error('服务器 Node 版本过低（需 18 及以上），无法调用澜枢通行证服务')

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), Math.max(1000, Number(config.passport.timeoutMs) || 6000))
  const headers = { accept: 'application/json' }
  if (body) headers['content-type'] = 'application/json; charset=utf-8'

  let res
  try {
    res = await fetch(base + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    })
  } catch (err) {
    const timeout = err?.name === 'AbortError'
    throw new Error(timeout ? '澜枢通行证服务响应超时，请稍后重试' : '连不上澜枢通行证服务')
  } finally {
    clearTimeout(timer)
  }

  let json = null
  try {
    json = await res.json()
  } catch {
    throw new Error(`澜枢通行证服务返回异常（HTTP ${res.status}）`)
  }

  if (!res.ok) {
    // 通行证的 error 是可以直接展示的中文提示
    const msg = (json && typeof json.error === 'string' && json.error) || `澜枢通行证服务返回 HTTP ${res.status}`
    const err = new Error(msg)
    err.status = res.status
    throw err
  }
  return json
}

/** 健康检查：给运维/状态页用，失败不抛异常 */
export async function passportHealth() {
  if (!passportEnabled()) return { ok: false, reason: 'not_configured' }
  try {
    const r = await callPassport('/passport/health')
    return { ok: !!r.ok, service: r.service || '', db: r.db || '' }
  } catch (err) {
    return { ok: false, reason: err.message }
  }
}

/** 账号密码换通行证会话 */
export async function passportLogin(username, password) {
  const json = await callPassport('/passport/login', {
    method: 'POST',
    body: { username: String(username || ''), password: String(password || '') },
  })
  const user = json && json.user
  const uid = normalizeUid(user && user.uid)
  if (!uid) throw new Error('澜枢通行证未返回有效的 UID')
  return { token: String(json.token || ''), user: { username: String(user.username || ''), uid } }
}

/** 校验通行证令牌，60 秒内同一令牌走缓存 */
export async function passportVerify(token) {
  const key = String(token || '').trim()
  if (!key) return { valid: false }

  const hit = verifyCache.get(key)
  if (hit && hit.until > Date.now()) return hit.value

  const json = await callPassport('/passport/verify?token=' + encodeURIComponent(key))
  let value
  if (json && json.valid) {
    const uid = normalizeUid(json.user && json.user.uid)
    value = uid ? { valid: true, user: { username: String(json.user.username || ''), uid } } : { valid: false }
  } else {
    value = { valid: false }
  }

  // 缓存别撑太大：超过 500 条先清空，站长老账号场景够用
  if (verifyCache.size > 500) verifyCache.clear()
  verifyCache.set(key, { until: Date.now() + Math.max(0, Number(config.passport.cacheMs) || 0), value })
  return value
}

/** 解绑 / 注销时把缓存也清掉，避免刚失效的令牌还被放行 */
export function forgetToken(token) {
  verifyCache.delete(String(token || '').trim())
}
