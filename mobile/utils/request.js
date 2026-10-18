import { APP } from '@/config.js'
import { store, clearProfile, isLogin } from '@/utils/store.js'
import { toast } from '@/utils/format.js'

/**
 * 统一请求封装
 *
 * 后端约定：
 *   - POST + application/x-www-form-urlencoded
 *   - 每个请求必须带 appid + backstage（站长账号）
 *   - 需要终端用户身份的接口再带 user + pass
 *   - 响应 code 是字符串：'1' 成功 / '-1' 失败 / '0' 功能关闭 / '-2' 封禁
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

/**
 * @param {string} path  接口路径，如 '/api/user_api_land'
 * @param {object} params 业务参数
 * @param {object} opt   { auth 是否附加登录态(默认 true), silent 是否静默, loading 是否显示加载态 }
 */
export function request(path, params = {}, opt = {}) {
  const { auth = true, silent = false, loading = false, loadingText = '加载中' } = opt

  const body = { appid: APP.appid, backstage: APP.backstage, ...params }
  if (auth && isLogin()) {
    body.user = store.profile.username
    body.pass = store.profile.pass
  }

  if (loading) uni.showLoading({ title: loadingText, mask: true })

  return new Promise((resolve, reject) => {
    uni.request({
      url: APP.baseUrl + path,
      method: 'POST',
      timeout: 20000,
      header: { 'content-type': 'application/x-www-form-urlencoded' },
      data: encode(body),
      success(res) {
        if (loading) uni.hideLoading()
        const d = parse(res.data)
        if (!d || typeof d !== 'object') {
          if (!silent) toast('服务器返回异常')
          return reject(new Error('bad-response'))
        }
        const code = String(d.code)
        if (code === '1') return resolve(d)

        if (code === '-2') {
          clearProfile()
          uni.showModal({
            title: '账号已被封禁',
            content: d.msg || '请联系站长处理',
            showCancel: false,
          })
          return reject(d)
        }
        if (code === '0') {
          uni.showModal({
            title: '功能未开放',
            content: d.msg || '该功能暂未开启',
            showCancel: false,
          })
          return reject(d)
        }
        if (!silent) toast(d.msg || '操作失败')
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

/** 需要登录才能做的动作：未登录时引导去登录页 */
export function requireLogin() {
  if (isLogin()) return true
  uni.showModal({
    title: '需要登录',
    content: '登录后才能使用该功能',
    confirmText: '去登录',
    success: (r) => {
      if (r.confirm) uni.navigateTo({ url: '/pages/login/login' })
    },
  })
  return false
}
