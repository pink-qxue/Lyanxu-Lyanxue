/** 通用小工具 */

export function toast(title, icon = 'none') {
  uni.showToast({ title, icon, duration: 1800 })
}

export function toastOk(title) {
  uni.showToast({ title, icon: 'success', duration: 1500 })
}

export function confirm(content, title = '提示') {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      success: (r) => resolve(!!r.confirm),
      fail: () => resolve(false),
    })
  })
}

export function alert(content, title = '提示') {
  return new Promise((resolve) => {
    uni.showModal({ title, content, showCancel: false, success: () => resolve() })
  })
}

/** 秒级时间戳 → YYYY-MM-DD */
export function day(ts) {
  if (!ts) return '—'
  const d = new Date(Number(ts) * 1000)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 秒级时间戳 → YYYY-MM-DD HH:mm */
export function datetime(ts) {
  if (!ts) return '—'
  const d = new Date(Number(ts) * 1000)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 剩余天数（会员） */
export function daysLeft(ts) {
  if (!ts) return 0
  const ms = Number(ts) * 1000 - Date.now()
  return ms <= 0 ? 0 : Math.ceil(ms / 86400000)
}

export function copy(text) {
  uni.setClipboardData({
    data: String(text || ''),
    success: () => toastOk('已复制'),
  })
}

/** 当前运行平台，用于检测更新时按平台过滤 */
export function platform() {
  let p = 'h5'
  // #ifdef APP-PLUS
  p = uni.getSystemInfoSync().platform === 'ios' ? 'ios' : 'android'
  // #endif
  // #ifdef MP-WEIXIN
  p = 'weixin'
  // #endif
  // #ifdef MP-ALIPAY
  p = 'alipay'
  // #endif
  return p
}

/** ========== 安全转换（后端字段类型不统一，所有响应取值都过这里） ========== */

/** 任意值 → 字符串（null/undefined → ''） */
export function toStr(v) {
  if (v == null) return ''
  if (typeof v === 'string') return v
  return String(v)
}

/** 任意值 → 数字（NaN → 0） */
export function toNum(v) {
  if (v == null || v === '') return 0
  const n = Number(v)
  return Number.isNaN(n) ? 0 : n
}

/** 任意值 → 对象（非对象 → {}） */
export function toObj(v) {
  return v != null && typeof v === 'object' && !Array.isArray(v) ? v : {}
}

/** 任意值 → 数组 */
export function toArr(v) {
  return Array.isArray(v) ? v : []
}

/** 任意值 → 数组（别名，语义同 toArr） */
export function toList(v) {
  return toArr(v)
}

/** 松散真值：'1' / 1 / true / 'true' 都算真 */
export function toBool(v) {
  if (v == null) return false
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  const s = String(v)
  return s === '1' || s === 'true'
}

/** 空串/空值回落默认文案 */
export function orText(v, def) {
  const s = toStr(v)
  return s === '' ? def : s
}

/** 取首字大写，用作头像占位（空值回落 ?） */
export function initial(v) {
  const s = toStr(v)
  return s === '' ? '?' : s.slice(0, 1).toUpperCase()
}

/** 字符串是否包含 */
export function hasText(v, kw) {
  return toStr(v).indexOf(kw) >= 0
}
