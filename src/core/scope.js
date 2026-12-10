import bcrypt from 'bcryptjs'
import db from '../db.js'
import { fail } from './response.js'

/**
 * 认证模型（§4）
 *
 * 原版没有 token，每次请求都带凭据：
 *   站长     ：backstage + pass/password（敏感操作再加 appid 对应的 key）
 *   终端用户 ：user + pass（在该 appid 下唯一）
 *
 * 解析失败一律返回同一句「API不存在或账号不匹配」，
 * 不区分「应用不存在」与「不是你的应用」——避免信息泄露。
 */

export const SCOPE_FAIL = () => fail('API不存在或账号不匹配')

/** 平台把应用冻结了：所有终端用户接口直接拒绝 */
export const APP_FROZEN = () => fail('该应用已被平台暂停服务，请联系应用方')

const s = (v) => (v === undefined || v === null ? '' : String(v).trim())

/**
 * 站长全量凭据校验（4.3）
 * backstage 优先，其次 user —— 与原版一致
 */
export async function resolveApp(params = {}) {
  const appid = s(params.appid)
  if (!appid) return { ok: false, res: SCOPE_FAIL() }

  const app = await db('api_apps').where({ appid }).first()
  if (!app) return { ok: false, res: SCOPE_FAIL() }
  if (app.platform_status === 'frozen') return { ok: false, res: APP_FROZEN() }

  const bossName = s(params.backstage) || s(params.user)
  const bossPass = s(params.password) || s(params.pass)
  if (!bossName) return { ok: false, res: SCOPE_FAIL() }

  const boss = await db('admin').where({ username: bossName }).first()
  if (!boss) return { ok: false, res: SCOPE_FAIL() }
  if (boss.status !== 'active') return { ok: false, res: fail('账号已被禁用') }

  const passOk = bossPass ? await bcrypt.compare(bossPass, boss.password_hash) : false
  if (!passOk) return { ok: false, res: SCOPE_FAIL() }

  // 归属校验：该应用必须属于这个站长
  if (String(boss.id) !== String(app.admin_id)) return { ok: false, res: SCOPE_FAIL() }

  return { ok: true, app, boss }
}

/**
 * 只按 backstage 用户名定位应用（终端用户流程用）
 *
 * 注册 / 登录 / 签到 / 购买这些流程里，`pass` 是**终端用户**的密码，
 * 不可能同时是站长密码。原版就是只用 backstage 找到站长再定位应用。
 * 若请求里显式带了 `password`（站长密码），则额外校验。
 */
export async function locateApp(params = {}) {
  const appid = s(params.appid)
  if (!appid) return { ok: false, res: SCOPE_FAIL() }
  const app = await db('api_apps').where({ appid }).first()
  if (!app) return { ok: false, res: SCOPE_FAIL() }
  if (app.platform_status === 'frozen') return { ok: false, res: APP_FROZEN() }

  const bossName = s(params.backstage) || s(params.user)
  if (!bossName) return { ok: false, res: SCOPE_FAIL() }
  const boss = await db('admin').where({ username: bossName }).first()
  if (!boss) return { ok: false, res: SCOPE_FAIL() }
  if (boss.status !== 'active') return { ok: false, res: fail('账号已被禁用') }
  if (String(boss.id) !== String(app.admin_id)) return { ok: false, res: SCOPE_FAIL() }

  if (s(params.password)) {
    const okPass = await bcrypt.compare(s(params.password), boss.password_hash)
    if (!okPass) return { ok: false, res: SCOPE_FAIL() }
  }

  return { ok: true, app, boss }
}

/** 终端用户身份校验（user + pass，限定在该 app 下） */
export async function member(app, params = {}) {
  const username = s(params.user)
  const pass = s(params.pass)
  if (!username || !pass) return { ok: false, res: fail('账号或密码不正确') }

  const row = await db('app_users').where({ app_id: app.id, username }).first()
  if (!row) return { ok: false, res: fail('账号或密码不正确') }
  const okPass = await bcrypt.compare(pass, row.password_hash)
  if (!okPass) return { ok: false, res: fail('账号或密码不正确') }

  return { ok: true, user: row }
}

/** 敏感操作：校验 API 密匙 */
export function checkKey(app, key) {
  if (!s(key)) return fail('缺少API密匙')
  if (s(key) !== String(app.secret)) return fail('API密匙错误')
  return null
}

/** 站长是否会员（§7.1 —— 站长级概念，与终端用户会员无关） */
export function bossIsVip(boss) {
  if (!boss?.vip_expires_at) return false
  const t = new Date(String(boss.vip_expires_at).replace(' ', 'T')).getTime()
  return Number.isFinite(t) && t > Date.now()
}

/** 终端用户是否会员（由商品 / 卡密买出来的） */
export function userIsVip(user) {
  if (!user?.vip_expires_at) return false
  const t = new Date(String(user.vip_expires_at).replace(' ', 'T')).getTime()
  return Number.isFinite(t) && t > Date.now()
}
