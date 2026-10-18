import { request } from '@/utils/request.js'
import { saveAuth } from '@/utils/store.js'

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
  return r
}

export async function adminRegister({ username, password, email, qq }) {
  const r = await request(
    '/admin/api/register',
    { username, password, email, qq },
    { auth: false, appid: false, loading: true, loadingText: '注册中' },
  )
  saveAuth({ token: r.token, admin: r.admin, apps: r.apps })
  return r
}

/** 拉当前站长资料 + 应用列表（用于启动时校验令牌是否还有效） */
export const adminMe = () => request('/admin/api/me', {}, { silent: true, appid: false, noRedirect: true })

export const adminLogout = () => request('/admin/api/logout', {}, { silent: true, appid: false, noRedirect: true })

export const changePassword = (oldpass, newpass) =>
  request('/admin/api/password', { oldpass, newpass }, { loading: true, appid: false })

export const changeEmail = (email) => request('/admin/api/email', { email }, { loading: true, appid: false })

/* ---------------- 应用 ---------------- */

export const appsList = () => request('/admin/api/apps_list', {}, { silent: true, appid: false })

export const appCreate = (name) => request('/admin/api/api_create', { name }, { loading: true })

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

/* ---------------- 商品管理 ---------------- */

export const shopList = () => request('/admin/api/shop_obtain_list', {}, { silent: true })

/** 带 id 走修改，不带 id 走新建 */
export const shopSave = (params) =>
  request(params.id ? '/admin/api/shop_api_modify' : '/admin/api/shop_api_establish', params, { loading: true })

export const shopDelete = (id) => request('/admin/api/shop_api_delete', { id }, { loading: true })

export const orderList = (limit = 30) => request('/admin/api/shop_order_list', { limit }, { silent: true })

/* ---------------- 反馈 ---------------- */

export const feedbackList = () => request('/admin/api/feedback_api_list', {}, { silent: true })

export const feedbackReply = (id, reply) =>
  request('/admin/api/feedback_reply', { id, reply }, { loading: true, loadingText: '发送中' })

export const feedbackDelete = (id) => request('/admin/api/feedback_api_delete', { id }, { loading: true })
