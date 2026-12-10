import crypto from 'node:crypto'
import config from '../config.js'

/**
 * 管理后台令牌（Web 端用）
 * 原版管理端是安卓 App，靠 backstage + 密码每次请求；
 * Web 后台不能每次带密码，所以签一个 HMAC 令牌。
 * 管理 API 同时兼容两种方式：Authorization: Bearer <token> 或 body 里的 backstage+password。
 */

const b64u = (buf) => Buffer.from(buf).toString('base64url')

function hmac(data) {
  return crypto.createHmac('sha256', config.token.secret).update(data).digest('base64url')
}

/**
 * scope 区分两层后台：
 *   'boss'     —— 站长（admin 表）
 *   'platform' —— 平台最终管理员（platform_admins 表）
 * 两层令牌互不通用：平台令牌不能冒充站长操作其应用，站长令牌也进不了平台后台。
 */
export function signToken(payload, ttlHours = config.token.ttlHours) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlHours * 3600 }
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const data = `${head}.${b64u(JSON.stringify(body))}`
  return `${data}.${hmac(data)}`
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const data = `${parts[0]}.${parts[1]}`
  const expect = hmac(data)
  const got = parts[2]
  if (got.length !== expect.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expect))) return null
  try {
    const body = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    if (!body.exp || body.exp < Math.floor(Date.now() / 1000)) return null
    return body
  } catch {
    return null
  }
}

export function bearer(request) {
  const raw = request.headers?.authorization || ''
  const m = /^Bearer\s+(.+)$/i.exec(raw.trim())
  return m ? m[1].trim() : null
}
