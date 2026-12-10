import { APP } from '@/config.js'
import { store, clearAuth } from '@/utils/store.js'
import { pstore, clearPlatformAuth } from '@/utils/pstore.js'
import { toast } from '@/utils/format.js'

/**
 * 统一请求封装（站长管理台）
 *
 * 后端约定：
 *   - POST + application/x-www-form-urlencoded
 *   - 鉴权用 Authorization: Bearer <token>
 *   - 除登录/注册外，绝大多数管理接口还需要 appid（指明操作哪个应用）
 *   - 响应 code 是字符串：'1' 成功 / '-1' 失败 / '0' 功能关闭
 */

const str = (v) => (v === undefined || v === null ? '' : String(v))

function encode(obj) {
  return Object.keys(obj)
    .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(str(obj[k])))
    .join('&')
}

function parse(data) {
  if (data && typeof data === 'object') return data
  try {
    return JSON.parse(String(data))
  } catch (e) {
    return null
  }
}

/* ------------------------------------------------------------------
 * 加载态计数
 * 并发请求时只让最后一个收尾，避免 A 请求 hideLoading 把 B 的 loading 关掉。
 * 这里其实是「谁开的谁关」的引用计数：计数归零才真正 hide。
 * ------------------------------------------------------------------ */
let loadingCount = 0

function showLoading(title) {
  loadingCount += 1
  if (loadingCount === 1) uni.showLoading({ title: title || '加载中', mask: true })
}

function hideLoading() {
  loadingCount = Math.max(0, loadingCount - 1)
  if (loadingCount === 0) uni.hideLoading()
}

/* ------------------------------------------------------------------
 * 令牌失效 → 回登录页（并发请求只跳一次）
 * 站长令牌回 /pages/login/login，平台令牌回 /pages/platform/login
 * ------------------------------------------------------------------ */
let leaving = false

function backToLogin(msg, scope = 'boss') {
  const platform = scope === 'platform'
  if (platform) clearPlatformAuth()
  else clearAuth()
  if (leaving) return
  leaving = true
  uni.showToast({ title: msg || '登录已失效', icon: 'none' })
  setTimeout(() => {
    leaving = false
    if (platform) uni.reLaunch({ url: '/pages/platform/login' })
    else uni.reLaunch({ url: '/pages/login/login' })
  }, 600)
}

/** 统一的失败对象：页面 catch 里拿到的永远是 { code, msg } 形状 */
/** 错误类：页面 catch 里用 err instanceof ReqError 区分业务错误 */
export class ReqError {
  constructor(code, msg) {
    this.code = String(code)
    this.msg = msg
  }
}

function failure(code, msg) {
  return new ReqError(code, msg)
}

/**
 * @param {string} path   接口路径，如 '/admin/api/user_list'
 * @param {object} params 业务参数
 * @param {object} opt
 *    auth        是否带 Bearer 令牌（默认 true）
 *    scope       'boss' 用站长令牌（默认）/ 'platform' 用平台令牌
 *    appid       是否自动附加当前 appid（默认 true）
 *    silent      失败时不弹 toast（默认 false）
 *    loading     是否显示加载态
 *    noRedirect  令牌失效时是否不自动跳登录页
 */
export function request(path, params = {}, opt = {}) {
  const {
    auth = true,
    scope = 'boss',
    appid = true,
    silent = false,
    loading = false,
    loadingText = '加载中',
    noRedirect = false,
  } = opt

  const platform = scope === 'platform'
  const token = platform ? pstore.token : store.token

  const body = { ...params }
  // 平台接口是跨应用的，不需要 appid
  if (appid && !platform && store.appid && body.appid === undefined) body.appid = store.appid

  const header = { 'content-type': 'application/x-www-form-urlencoded' }
  if (auth && token) header.Authorization = 'Bearer ' + token

  if (loading) showLoading(loadingText)

  return new Promise((resolve, reject) => {
    // 保证 loading 只在本请求内收尾一次（success / fail 二选一，但保险起见加个开关）
    let closed = false
    const close = () => {
      if (closed) return
      closed = true
      if (loading) hideLoading()
    }

    uni.request({
      url: APP.baseUrl + path,
      method: 'POST',
      timeout: 20000,
      header,
      data: encode(body),
      success(res) {
        close()

        if (res.statusCode === 404) {
          if (!silent) toast('接口不存在（' + path + '）')
          return reject(failure('-1', '接口不存在'))
        }
        if (res.statusCode >= 500) {
          if (!silent) toast('服务器错误 ' + res.statusCode)
          return reject(failure('-1', '服务器错误 ' + res.statusCode))
        }

        const d = parse(res.data)
        if (!d || typeof d !== 'object') {
          if (!silent) toast('服务器返回异常')
          return reject(failure('-1', '服务器返回异常'))
        }

        const code = String(d.code)
        if (code === '1') return resolve(d)

        const msg = d.msg || '操作失败'

        // 令牌失效：清登录态（跳不跳由 noRedirect 决定）
        if (/登录状态已失效|请重新登录|令牌/.test(msg)) {
          if (!noRedirect) {
            backToLogin(msg, scope)
            return reject(failure(code, msg))
          }
          if (platform) clearPlatformAuth()
          else clearAuth()
          return reject(failure(code, msg))
        }

        if (!silent) toast(msg)
        return reject(failure(code, msg))
      },
      fail(err) {
        close()
        if (!silent) toast('网络异常，请检查网络后重试')
        reject(failure('-1', (err && err.errMsg) || '网络异常'))
      },
    })
  })
}

/**
 * 单纯探活：用于「检测更新」这类不需要业务参数的场景，
 * 直接 GET 一个静态文件/健康检查接口，不弹任何提示。
 */
export function probe(url, timeout = 8000) {
  return new Promise((resolve) => {
    uni.request({
      url,
      method: 'GET',
      timeout,
      success: (res) => resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode }),
      fail: () => resolve({ ok: false, status: 0 }),
    })
  })
}
