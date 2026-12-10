import { store, logout } from './store.js'
import { pstore, platformLogout } from './pstore.js'
import { toast } from './toast.js'

/**
 * 后端所有接口都是 POST + x-www-form-urlencoded（兼容原 App），
 * 管理端带 Bearer 令牌。
 *
 * 两套后台按路径前缀自动选令牌：
 *   /platform/api/**  → 平台令牌（platform_admins）
 *   其余             → 站长令牌（admin）
 */
const isPlatform = (path) => path.startsWith('/platform/api')

export async function post(path, body = {}) {
  const headers = { 'content-type': 'application/x-www-form-urlencoded' }
  const token = isPlatform(path) ? pstore.token : store.token
  if (token) headers.authorization = `Bearer ${token}`

  const payload = {}
  for (const [k, v] of Object.entries(body)) {
    if (v === undefined || v === null) continue
    payload[k] = typeof v === 'boolean' ? (v ? '1' : '0') : String(v)
  }

  let res
  try {
    res = await fetch(path, { method: 'POST', headers, body: new URLSearchParams(payload).toString() })
  } catch {
    toast.error('网络异常，请检查服务是否启动')
    return { code: '-1', msg: '网络异常' }
  }

  let json = null
  try {
    json = await res.json()
  } catch {
    toast.error(`服务器返回异常（HTTP ${res.status}）`)
    return { code: '-1', msg: '返回格式异常' }
  }

  if (json.code === '-1' && String(json.msg).includes('登录状态已失效')) {
    if (isPlatform(path)) {
      platformLogout()
      toast.error('平台登录已过期，请重新登录')
      setTimeout(() => (location.hash = '#/platform/login'), 300)
    } else {
      logout()
      toast.error('登录已过期，请重新登录')
      setTimeout(() => (location.hash = '#/login'), 300)
    }
  }
  return json
}

export async function upload(path, file, fields = {}) {
  const fd = new FormData()
  fd.append('file', file)
  for (const [k, v] of Object.entries(fields)) fd.append(k, v)
  const res = await fetch(path, {
    method: 'POST',
    headers: store.token ? { authorization: `Bearer ${store.token}` } : {},
    body: fd,
  })
  return res.json()
}

/** 常用：调用并自动提示失败 */
export async function call(path, body = {}, { silent = false } = {}) {
  const r = await post(path, body)
  if (r.code === '1') {
    if (!silent) toast.success(r.msg || '操作成功')
  } else if (r.code === '0') {
    toast.error(r.msg || '该功能已关闭')
  } else if (!silent) {
    toast.error(r.msg || '操作失败')
  }
  return r
}

export const fmtTime = (sec) => {
  if (!sec) return '-'
  const d = new Date(sec * 1000)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export const fmtDate = (sec) => (sec ? fmtTime(sec).slice(0, 10) : '-')
