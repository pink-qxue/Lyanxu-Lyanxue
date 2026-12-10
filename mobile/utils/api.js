import { request } from '@/utils/request.js'
import { store, saveAuth } from '@/utils/store.js'
import { savePlatformAuth, clearPlatformAuth } from '@/utils/pstore.js'

/**
 * 登录返回里可能带 platform_token：
 * admin 这类账号既是站长、又是平台管理员，后端登录时顺手签发一张平台令牌。
 * 这里把它存进平台登录态，移动端就能像网页端一样「登录一次，平台后台直接进」。
 * 普通站长（返回空串）则清掉平台登录态，避免串号。
 */
function syncPlatformTicket(r) {
  const pt = String((r && r['platform_token']) || '')
  if (pt == '') {
    clearPlatformAuth()
    return
  }
  const a = (r && r['admin']) || {}
  savePlatformAuth({
    token: pt,
    admin: { username: String(a['username'] || ''), nickname: '', role: 'owner' },
  })
}

/**
 * 站长管理接口封装
 *
 * 路径全部以 /admin/api/ 开头，与电脑端后台是同一套接口。
 */

/* ---------------- 站长身份 ---------------- */

export async function adminLogin(username, password) {
  const r = await request(
    '/admin/api/login',
    { username, password },
    { auth: false, appid: false, loading: true, loadingText: '登录中' },
  )
  saveAuth({ token: r.token, admin: r.admin, apps: r.apps })
  syncPlatformTicket(r)
  return r
}

/* ---------------- 澜枢通行证（只用于站长登录） ---------------- */

/** 登录页用它决定要不要显示通行证入口（公开接口） */
export const passportConfig = () => request('/admin/api/passport_config', {}, { auth: false, appid: false, silent: true, noRedirect: true })

/** 通行证账号密码登录：由本站后端代转，移动端不直接连通行证服务 */
export async function passportLogin(username, password) {
  const r = await request(
    '/admin/api/passport_login',
    { username, password },
    { auth: false, appid: false, loading: true, loadingText: '通行证登录中' },
  )
  saveAuth({ token: r.token, admin: r.admin, apps: r.apps })
  syncPlatformTicket(r)
  return r
}

export async function adminRegister({ username, password, email, qq }) {
  const r = await request(
    '/admin/api/register',
    { username, password, email, qq },
    { auth: false, appid: false, loading: true, loadingText: '注册中' },
  )
  saveAuth({ token: r.token, admin: r.admin, apps: r.apps })
  syncPlatformTicket(r)
  return r
}

/** 拉当前站长资料 + 应用列表（用于启动时校验令牌是否还有效） */
export const adminMe = () => request('/admin/api/me', {}, { silent: true, appid: false, noRedirect: true })

export const adminLogout = () => request('/admin/api/logout', {}, { silent: true, appid: false, noRedirect: true })

export const changePassword = (oldpass, newpass) =>
  request('/admin/api/password', { oldpass, newpass }, { loading: true, appid: false })

export const changeEmail = (email) => request('/admin/api/email', { email }, { loading: true, appid: false })

/** 绑定 / 修改 QQ（传空字符串解绑） */
export const changeQQ = (qq) => request('/admin/api/qq', { qq }, { loading: true, appid: false })

/* ---------------- 应用 ---------------- */

export const appsList = () => request('/admin/api/apps_list', {}, { silent: true, appid: false })

/* 新建应用：不能带当前 appid，否则后端会当成「指定 appid」判重 */
export const appCreate = (name) => request('/admin/api/api_create', { name }, { loading: true, appid: false })

export const appSecretReset = () => request('/admin/api/api_secret_reset', {}, { loading: true })

export const appRename = (name) => request('/admin/api/modify_api_name', { name }, { loading: true })

/* ---------------- 概览统计 ---------------- */

export const statistics = () => request('/admin/api/statistics_obtain', {}, { silent: true })

/** type: daystart | monthstart | dayregister | monthlyregistration | sign */
export const statisticsDetails = (type) => request('/admin/api/statistics_details', { type }, { silent: true })

/* ---------------- 用户管理 ---------------- */

export const userList = (params = {}) => request('/admin/api/user_list', params, { silent: true })

export const userDetails = (user) => request('/admin/api/user_query_details', { user }, { silent: true })

/** type: plus 增加 / reduce 扣除 */
export const userCoin = (user, type, value) =>
  request('/admin/api/user_api_coin', { user, type, value }, { loading: true, loadingText: '处理中' })

/** pay: y 年 / m 月 / d 天 / h 小时；type: plus 增加 / reduce 减少 */
export const userVip = (user, type, pay, value) =>
  request('/admin/api/user_vip', { user, type, pay, value }, { loading: true, loadingText: '处理中' })

/** days > 0 封禁对应天数；days <= 0 解封 */
export const userBan = (user, days) =>
  request(
    '/admin/api/user_api_ban',
    Number(days) > 0 ? { user, days } : { user, type: 'unban' },
    { loading: true, loadingText: '处理中' },
  )

export const userModify = (params) => request('/admin/api/user_api', params, { loading: true })

export const userDelete = (user) => request('/admin/api/user_api_delete', { user }, { loading: true })

/* ---------------- 卡密管理 ---------------- */

/** type: coin / vip；amount 金币数或会员天数；count 生成数量 */
export const codeCreate = (params) =>
  request('/admin/api/dense_api_establish', params, { loading: true, loadingText: '生成中' })

export const codeList = (params = {}) => request('/admin/api/dense_obtain_list', params, { silent: true })

export const codeRevoke = (id) => request('/admin/api/dense_api_delete', { id }, { loading: true })

/* 平台卡密：站长兑换自己的会员时长（不依赖 appid） */
export const vipRedeem = (code) =>
  request('/admin/api/vip_redeem', { code }, { loading: true, loadingText: '兑换中', appid: false })

export const vipCards = () => request('/admin/api/vip_cards', {}, { silent: true, appid: false })

/* ---------------- 商品管理 ---------------- */

export const shopList = () => request('/admin/api/shop_obtain_list', {}, { silent: true })

/** 单个商品详情（编辑页用） */
export const shopDetails = (id) => request('/admin/api/shop_obtain_details', { id }, { loading: true, loadingText: '读取中' })

/** 带 id 走修改，不带 id 走新建 */
export const shopSave = (params) =>
  request(params.id ? '/admin/api/shop_api_modify' : '/admin/api/shop_api_establish', params, { loading: true })

export const shopDelete = (id) => request('/admin/api/shop_api_delete', { id }, { loading: true })

export const orderList = (limit = 30) => request('/admin/api/shop_order_list', { limit }, { silent: true })

/* ---------------- 版本 / 检测更新 ---------------- */

/**
 * 检测更新
 * 后端按 version_code 比较；发布说明里写 [min:1.1.0] 即为强制更新，
 * 写 [platform:android,ios] 则只对这些平台推送。
 *
 * 注意 appid：这里显式透传当前应用，而不是让 request 自动附加，
 * 因为要连同 Bearer 令牌一起发，方便后端校验归属（后端也允许匿名查）。
 */
export const appCheckUpdate = (version, versionCode, platform, appid = '') =>
  request(
    '/api/app_check_update',
    { appid: appid || store.appid, version, version_code: versionCode, platform },
    { auth: true, appid: false, silent: true },
  )

/* ---------------- 反馈 ---------------- */

export const feedbackList = () => request('/admin/api/feedback_api_list', {}, { silent: true })

export const feedbackReply = (id, reply) =>
  request('/admin/api/feedback_reply', { id, reply }, { loading: true, loadingText: '发送中' })

export const feedbackDelete = (id) => request('/admin/api/feedback_api_delete', { id }, { loading: true })
