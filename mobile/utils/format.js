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
