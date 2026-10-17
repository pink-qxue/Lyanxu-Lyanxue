/**
 * 时间工具（§7.4）
 *
 * 约定：
 *   - 对外返回：**秒级整数**（PHP time() 风格）
 *   - 数据库：DATETIME 字符串 'YYYY-MM-DD HH:mm:ss'（本地时区）
 *   - 按天聚合：本地时区的 YYYY-MM-DD
 *
 * 严禁用 toISOString() 取日期：UTC+8 下本地零点会被算成前一天。
 */

const p2 = (n) => String(n).padStart(2, '0')

/** 'YYYY-MM-DD HH:mm:ss'（本地时区） */
export function fmt(d = new Date()) {
  if (!(d instanceof Date)) d = asDate(d)
  if (!d || Number.isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
}

/** 'YYYY-MM-DD'（本地时区） */
export function dayStr(d = new Date()) {
  if (!(d instanceof Date)) d = asDate(d)
  if (!d) return null
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

export const now = () => new Date()
export const nowStr = () => fmt(new Date())
export const today = () => dayStr(new Date())

export function monthStart(d = new Date()) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-01`
}

/** 兼容 Date / 'YYYY-MM-DD HH:mm:ss' / ISO / 秒级时间戳 */
export function asDate(v) {
  if (v === null || v === undefined || v === '') return null
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v
  if (typeof v === 'number') {
    const d = new Date(v < 1e12 ? v * 1000 : v)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const s = String(v).trim()
  if (/^\d+$/.test(s)) return asDate(Number(s))
  const norm = s.includes('T') ? s : s.replace(' ', 'T')
  const d = new Date(norm)
  return Number.isNaN(d.getTime()) ? null : d
}

/** 秒级整数 */
export function unix(v) {
  const d = asDate(v)
  return d ? Math.floor(d.getTime() / 1000) : 0
}

export const nowUnix = () => Math.floor(Date.now() / 1000)

/** 是否在未来（未过期） */
export function isFuture(v) {
  const d = asDate(v)
  return !!d && d.getTime() > Date.now()
}

export function addDays(d, days) {
  const base = asDate(d) || new Date()
  return new Date(base.getTime() + days * 86400000)
}

/* ------------------------------------------------------------------ *
 * 会员时长（§5.2.4）
 *   h = 1/24 天, d = 1, m = 30, y = 365
 *   plus  : base = max(现有到期, now)  → base + 天数   （续费不损失剩余天数）
 *   reduce: max(0, 现有到期 - 天数)
 * ------------------------------------------------------------------ */
export const UNIT_DAYS = { h: 1 / 24, d: 1, m: 30, y: 365 }

export function unitToMs(unit, value) {
  const f = UNIT_DAYS[unit]
  if (!f) return null
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * f * 86400000)
}

export function vipPlus(base, unit, value) {
  const ms = unitToMs(unit, value)
  if (ms === null) return null
  const b = asDate(base)
  const from = b && b.getTime() > Date.now() ? b : new Date()
  return new Date(from.getTime() + ms)
}

export function vipReduce(base, unit, value) {
  const ms = unitToMs(unit, value)
  if (ms === null) return null
  const b = asDate(base)
  if (!b) return null
  const left = b.getTime() - ms
  return left <= Date.now() ? null : new Date(left)
}

export default { fmt, dayStr, today, monthStart, asDate, unix, now, nowStr, nowUnix, isFuture, addDays, vipPlus, vipReduce }
