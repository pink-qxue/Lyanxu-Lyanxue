import db from '../../db.js'
import { fail } from '../../core/response.js'
import { bearer, verifyToken } from '../../core/token.js'
import bcrypt from 'bcryptjs'
import { S } from '../../core/validate.js'

/**
 * 管理端鉴权
 *
 * Web 后台用 Bearer 令牌；同时兼容原安卓管理端的 backstage + password 方式。
 */

export async function currentBoss(request, p = {}) {
  const payload = verifyToken(bearer(request))
  // 平台令牌（scope='platform'）不允许在站长接口里当作站长身份
  if (payload?.id && payload.scope !== 'platform') {
    const boss = await db('admin').where({ id: payload.id }).first()
    if (boss && boss.status === 'active') return boss
  }

  const name = S(p.backstage) || S(p.username)
  const pass = S(p.password) || S(p.pass)
  if (!name || !pass) return null
  const boss = await db('admin').where({ username: name }).first()
  if (!boss || boss.status !== 'active') return null
  const okPass = await bcrypt.compare(pass, boss.password_hash)
  return okPass ? boss : null
}

/** 只要站长身份 */
export async function requireBoss(request, p) {
  const boss = await currentBoss(request, p)
  if (!boss) return { ok: false, res: fail('登录状态已失效，请重新登录') }
  return { ok: true, boss }
}

/** 站长身份 + 指定应用（必须归属该站长） */
export async function requireApp(request, p) {
  const auth = await requireBoss(request, p)
  if (!auth.ok) return auth

  const appid = S(p.appid) || S(p.app_id)
  if (!appid) return { ok: false, res: fail('缺少 appid') }

  const app = await db('api_apps').where({ appid }).first()
  if (!app) return { ok: false, res: fail('应用不存在') }
  if (String(app.admin_id) !== String(auth.boss.id)) return { ok: false, res: fail('无权操作该应用') }

  return { ok: true, boss: auth.boss, app }
}

/** 应用是否被平台冻结（站长侧只读状态，不能自己解冻） */
export const isFrozen = (app) => app?.platform_status === 'frozen'

export const appOf = (row) => ({
  id: row.id,
  appid: row.appid,
  secret: row.secret,
  name: row.name,
  created: row.created_at,
  login_enabled: !!Number(row.login_enabled),
  login_closed_msg: row.login_closed_msg,
  register_enabled: !!Number(row.register_enabled),
  register_closed_msg: row.register_closed_msg,
  register_bonus: Number(row.register_bonus) || 0,
  register_vip_only: !!Number(row.register_vip_only),
  app_vip_only: !!Number(row.app_vip_only),
  sign_enabled: !!Number(row.sign_enabled),
  sign_closed_msg: row.sign_closed_msg,
  sign_bonus: Number(row.sign_bonus) || 0,
  wallet_enabled: !!Number(row.wallet_enabled),
  shop_enabled: !!Number(row.shop_enabled),
  shop_closed_msg: row.shop_closed_msg,
  mail_from: row.mail_from || '',
  mail_secret_set: !!row.mail_secret,
  // 平台冻结状态：站长只读，不能自己解
  status: row.platform_status || 'normal',
  freeze_reason: row.freeze_reason || '',
})
