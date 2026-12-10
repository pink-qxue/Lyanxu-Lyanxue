import manifest from '@/manifest.json'

/**
 * 版本信息（编译期取自 manifest.json，运行期不变）
 *
 * versionName "1.2.3"  ←→  versionCode 1002003
 * 编码规则：major*1e6 + minor*1e3 + patch，与后端 versionToCode 一致。
 */
export const APP_VERSION = manifest.versionName || '1.0.0'
export const APP_VERSION_CODE = Number(manifest.versionCode) || versionToCode(APP_VERSION)

export function versionToCode(v) {
  const m = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(String(v || ''))
  if (!m) return 0
  const [, a = 0, b = 0, c = 0] = m
  return Number(a) * 1000000 + Number(b) * 1000 + Number(c)
}

export function codeToVersion(code) {
  const n = Number(code) || 0
  if (n < 1000) return '1.0.0'
  const major = Math.floor(n / 1000000)
  const minor = Math.floor((n % 1000000) / 1000)
  const patch = n % 1000
  return `${major}.${minor}.${patch}`
}
