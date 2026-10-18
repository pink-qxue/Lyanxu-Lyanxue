import { APP } from '@/config.js'
import { store, clearAuth } from '@/utils/store.js'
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

let leaving = false

/** 令牌失效 → 清空登录态并回登录页（只跳一次，避免并发请求重复跳转） */
function backToLogin(msg) {
  clearAuth()
  if (leaving) return
  leaving = true
  uni.showToast({ title: msg || '登录已失效', icon: 'none' })
  setTimeout(() => {
    leaving = false
    uni.reLaunch({ url: '/pages/login/login' })
  }, 600)
}

/**
 * @param {string} path   接口路径，如 '/admin/api/user_list'
 * @param {object} params 业务参数
 * @param {object} opt
 *    auth     是否带 Bearer 令牌（默认 true）
 *    appid    是否自动附加当前 appid（默认 true）
 *    silent   失败时不弹 toast（默认 false）
 *    loading  是否显示加载态
 *    noRedirect  令牌失效时是否不自动跳登录页
 */
export function request(path, params = {}, opt = {}) {
  const { auth = true, appid = true, silent = false, loading = false, loadingText = '加载中', noRedirect = false } = opt

  const body = { ...params }
  if (appid && store.appid && body.appid === undefined) body.appid = store.appid

  const header = { 'content-type': 'application/x-www-form-urlencoded' }
  if (auth && store.token) header.Authorization = 'Bearer ' + store.token

  if (loading) uni.showLoading({ title: loadingText, mask: true })

  return new Promise((resolve, reject) => {
    uni.request({
      url: APP.baseUrl + path,
      method: 'POST',
      timeout: 20000,
      header,
      data: encode(body),
      success(res) {
        if (loading) uni.hideLoading()

        if (res.statusCode === 404) {
          if (!silent) toast('接口不存在（' + path + '）')
          return reject({ code: '-1', msg: '接口不存在' })
        }
        if (res.statusCode >= 500) {
          if (!silent) toast('服务器错误 ' + res.statusCode)
          return reject({ code: '-1', msg: '服务器错误' })
        }

        const d = parse(res.data)
        if (!d || typeof d !== 'object') {
          if (!silent) toast('服务器返回异常')
          return reject(new Error('bad-response'))
        }

        const code = String(d.code)
        if (code === '1') return resolve(d)

        const msg = d.msg || '操作失败'
        if (/登录状态已失效|请重新登录|令牌/.test(msg)) {
          if (noRedirect) {
            clearAuth()
            return reject(d)
          }
          backToLogin(msg)
          return reject(d)
        }

        if (!silent) toast(msg)
        return reject(d)
      },
      fail(err) {
        if (loading) uni.hideLoading()
        if (!silent) toast('网络异常，请检查网络后重试')
        reject(err)
      },
    })
  })
}
