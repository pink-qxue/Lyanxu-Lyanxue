import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr } from '../../core/time.js'
import { uuid, randomSecret, randomAppId } from '../../core/ids.js'
import { requireBoss, requireApp, appOf } from './guard.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * §6.2 应用管理
 */

const BOOL_FIELDS = {
  login_enabled: 'login_enabled',
  register_enabled: 'register_enabled',
  register_vip_only: 'register_vip_only',
  app_vip_only: 'app_vip_only',
  sign_enabled: 'sign_enabled',
  shop_enabled: 'shop_enabled',
  wallet_enabled: 'wallet_enabled',
}

const int = (v, def = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : def)

export default function register(app) {
  /* 应用列表 */
  route(app, '/admin/api/apps_list', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const rows = await db('api_apps').where({ admin_id: auth.boss.id }).orderBy('created_at', 'asc')
    return ok('获取成功', { list: rows.map(appOf) })
  })

  /* 新建应用 */
  route(app, '/admin/api/api_create', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const err = firstError(requireFields(p, [['name', '应用名称']]), maxLen(p.name, 120, '应用名称'))
    if (err) return err

    let appid = S(p.appid) || randomAppId(8)
    if (await db('api_apps').where({ appid }).first('id')) return fail('该 appid 已被占用')

    const id = uuid()
    await db('api_apps').insert({
      id,
      admin_id: auth.boss.id,
      appid,
      secret: randomSecret(),
      name: S(p.name),
      created_at: nowStr(),
      updated_at: nowStr(),
    })
    const row = await db('api_apps').where({ id }).first()
    return ok('创建成功', { app: appOf(row) })
  })

  /* 删除应用 */
  route(app, '/admin/api/api_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    await db.transaction(async (trx) => {
      const users = await trx('app_users').where({ app_id: s.app.id }).select('id')
      const ids = users.map((u) => u.id)
      if (ids.length) {
        await trx('app_coins').whereIn('user_id', ids).del()
        await trx('shop_orders').whereIn('user_id', ids).del()
      }
      await trx('app_coins').where({ app_id: s.app.id }).del()
      await trx('shop_orders').where({ app_id: s.app.id }).del()
      await trx('app_users').where({ app_id: s.app.id }).del()
      await trx('shop_items').where({ app_id: s.app.id }).del()
      await trx('redeem_codes').where({ app_id: s.app.id }).del()
      await trx('documents').where({ app_id: s.app.id }).del()
      await trx('feedbacks').where({ app_id: s.app.id }).del()
      await trx('releases').where({ app_id: s.app.id }).del()
      await trx('notices').where({ app_id: s.app.id }).del()
      await trx('stats').where({ app_id: s.app.id }).del()
      await trx('verify_codes').where({ app_id: s.app.id }).del()
      await trx('api_apps').where({ id: s.app.id }).del()
    })
    return ok('删除成功')
  })

  /* 改名称 */
  route(app, '/admin/api/modify_api_name', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['name', '应用名称']])
    if (err) return err
    await db('api_apps').where({ id: s.app.id }).update({ name: S(p.name), updated_at: nowStr() })
    return ok('修改成功')
  })

  /* 重置密钥 */
  route(app, '/admin/api/api_secret_reset', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const secret = randomSecret()
    await db('api_apps').where({ id: s.app.id }).update({ secret, updated_at: nowStr() })
    return ok('密钥已重置', { secret })
  })

  /* 通用开关/文案修改 */
  const updateApp = (path, fields) =>
    route(app, path, async (p, request) => {
      const s = await requireApp(request, p)
      if (!s.ok) return s.res

      const patch = { updated_at: nowStr() }
      for (const key of fields) {
        if (p[key] === undefined) continue
        if (BOOL_FIELDS[key]) {
          const v = String(p[key]).toLowerCase()
          patch[key] = ['1', 'true', 'on', 'yes'].includes(v) ? 1 : 0
        } else if (key.endsWith('_bonus')) {
          patch[key] = int(p[key], 0)
        } else {
          patch[key] = String(p[key]).slice(0, 255)
        }
      }
      if (Object.keys(patch).length === 1) return fail('没有需要修改的字段')
      await db('api_apps').where({ id: s.app.id }).update(patch)
      const row = await db('api_apps').where({ id: s.app.id }).first()
      return ok('修改成功', { app: appOf(row) })
    })

  updateApp('/admin/api/modify_api_login', ['login_enabled', 'login_closed_msg'])
  updateApp('/admin/api/modify_api_register', ['register_enabled', 'register_closed_msg'])
  updateApp('/admin/api/modify_api_registerjb', ['register_bonus'])
  updateApp('/admin/api/modify_api_registervip', ['register_vip_only', 'app_vip_only'])
  updateApp('/admin/api/modify_api_sign', ['sign_enabled', 'sign_closed_msg'])
  updateApp('/admin/api/modify_api_signjb', ['sign_bonus'])
  updateApp('/admin/api/modify_api_shop', ['shop_enabled', 'shop_closed_msg'])
  updateApp('/admin/api/modify_api_email', ['mail_from', 'mail_secret'])
}
