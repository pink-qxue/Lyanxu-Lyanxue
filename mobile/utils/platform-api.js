import { request } from '@/utils/request.js'
import { savePlatformAuth, patchPlatformAdmin } from '@/utils/pstore.js'

/**
 * 平台后台接口（最终管理员）
 *
 * 与站长接口完全分离：
 *   - 路径前缀 /platform/api/**
 *   - 令牌 scope = 'platform'，用 request(..., { scope: 'platform' })
 *   - 跨应用，不附加 appid
 *
 * 权限两级：
 *   owner   —— 超级管理员：删站长、删应用、迁移应用、管平台账号、清日志
 *   support —— 运营：只能查看与日常改资料，不能动上面的高危动作
 */

const P = { scope: 'platform', appid: false }
const PSilent = { scope: 'platform', appid: false, silent: true }

/* ---------------- 身份 ---------------- */

export async function platformLogin(username, password) {
  const r = await request(
    '/platform/api/login',
    { username, password },
    { auth: false, appid: false, loading: true, loadingText: '登录中' },
  )
  savePlatformAuth({ token: r.token, admin: r.admin })
  return r
}

export const platformMe = () => request('/platform/api/me', {}, { ...PSilent, noRedirect: true })

export const platformLogout = () => request('/platform/api/logout', {}, { ...PSilent, noRedirect: true })

export const platformPassword = (oldpass, newpass) =>
  request('/platform/api/password', { oldpass, newpass }, { ...P, loading: true })

/* ---------------- 概览 ---------------- */

export const platformOverview = () => request('/platform/api/overview', {}, PSilent)

/* ---------------- 站长 ---------------- */

export const bossList = (params = {}) => request('/platform/api/boss_list', params, PSilent)

export const bossDetails = (id) => request('/platform/api/boss_details', { id }, { ...P, loading: true, loadingText: '读取中' })

/** status: active / disabled；reason 会写进操作日志 */
export const bossUpdate = (params) => request('/platform/api/boss_update', params, { ...P, loading: true })

export const bossPassword = (id, password) =>
  request('/platform/api/boss_password', { id, password }, { ...P, loading: true })

/** days 可负（扣减） */
export const bossVip = (id, days) => request('/platform/api/boss_vip', { id, days }, { ...P, loading: true })

export const bossCreate = (params) => request('/platform/api/boss_create', params, { ...P, loading: true })

export const bossDelete = (id) => request('/platform/api/boss_delete', { id }, { ...P, loading: true })

/* ---------------- 应用 ---------------- */

export const platformAppList = (params = {}) => request('/platform/api/app_list', params, PSilent)

/** status: frozen / normal；reason 冻结原因会回传给终端用户 */
export const platformAppUpdate = (params) =>
  request('/platform/api/app_update', params, { ...P, loading: true })

export const platformAppTransfer = (id, bossId) =>
  request('/platform/api/app_transfer', { id, boss_id: bossId }, { ...P, loading: true })

export const platformAppDelete = (id) => request('/platform/api/app_delete', { id }, { ...P, loading: true })

/* ---------------- 终端用户 ---------------- */

export const platformUserList = (params = {}) => request('/platform/api/user_list', params, PSilent)

/** status: banned / active */
export const platformUserUpdate = (params) => request('/platform/api/user_update', params, { ...P, loading: true })

/* ---------------- 平台账号 ---------------- */

export const platformAdmins = () => request('/platform/api/admins_list', {}, PSilent)

export const platformAdminCreate = (params) =>
  request('/platform/api/admin_create', params, { ...P, loading: true })

export const platformAdminUpdate = (params) =>
  request('/platform/api/admin_update', params, { ...P, loading: true })

export const platformAdminDelete = (id) => request('/platform/api/admin_delete', { id }, { ...P, loading: true })

/** 我的账号改资料（support 也能改自己） */
export async function platformPatchMe(params) {
  const r = await platformAdminUpdate(params)
  if (r.admin) patchPlatformAdmin(r.admin)
  return r
}

/* ---------------- 日志 ---------------- */

export const platformLogs = (params = {}) => request('/platform/api/log_list', params, PSilent)

export const platformLogClear = () => request('/platform/api/log_clear', {}, { ...P, loading: true })

/* ==================================================================
 * 站长社区（跨应用广场）
 *
 * 同一组接口挂两个前缀：
 *   站长身份 → /admin/api/square_*   （scope: 'boss'）
 *   平台身份 → /platform/api/square_*（scope: 'platform'）
 * 所以下面每个方法都接受 as 参数决定走哪边。
 * ================================================================== */

const sq = (as, name) => `${as === 'platform' ? '/platform/api' : '/admin/api'}/square_${name}`

function sqOpt(as, extra = {}) {
  const platform = as === 'platform'
  return {
    scope: platform ? 'platform' : 'boss',
    // 社区是全网广场，不需要限定在某个应用里
    appid: false,
    ...extra,
  }
}

export const squareBoards = (as = 'boss') => request(sq(as, 'boards'), {}, sqOpt(as, { silent: true }))

/** sort: active 最新回复 / new 最新发布 / hot 最热 */
export const squarePosts = (as = 'boss', params = {}) =>
  request(sq(as, 'posts'), params, sqOpt(as, { silent: true }))

export const squarePost = (as, id) =>
  request(sq(as, 'post'), { id }, sqOpt(as, { silent: true }))

export const squareCreate = (as, params) =>
  request(sq(as, 'create'), params, sqOpt(as, { loading: true, loadingText: '发布中' }))

/** parent_id 有值即二级回复 */
export const squareReply = (as, params) =>
  request(sq(as, 'reply'), params, sqOpt(as, { loading: true, loadingText: '发送中' }))

/** type: post / reply */
export const squareLike = (as, id, type = 'post') =>
  request(sq(as, 'like'), { id, type }, sqOpt(as))

export const squareMine = (as = 'boss') => request(sq(as, 'mine'), {}, sqOpt(as, { silent: true }))

export const squareDelete = (as, id) => request(sq(as, 'delete'), { id }, sqOpt(as, { loading: true }))

/** 平台专属：置顶 / 精华 / 锁定 / 隐藏（pinned、spotlight、locked 传 1/0） */
export const squareFlag = (id, params) =>
  request(sq('platform', 'flag'), { id, ...params }, sqOpt('platform', { loading: true }))

/** 平台专属：板块新建/修改（带 id 为修改） */
export const squareBoardSave = (params) =>
  request(sq('platform', 'board_save'), params, sqOpt('platform', { loading: true }))

export const squareBoardDelete = (id) =>
  request(sq('platform', 'board_delete'), { id }, sqOpt('platform', { loading: true }))
