import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, fmt, unix, vipPlus, vipReduce } from '../../core/time.js'
import { addCoin, spendCoin } from '../../core/coin.js'
import { requireApp } from './guard.js'
import { requireFields, positiveInt, oneOf, firstError, S } from '../../core/validate.js'

/**
 * §6.2 用户管理
 */

const isBanned = (u) => !!u.banned_until && new Date(String(u.banned_until).replace(' ', 'T')).getTime() > Date.now()
const isVip = (u) => !!u.vip_expires_at && new Date(String(u.vip_expires_at).replace(' ', 'T')).getTime() > Date.now()

const userView = (u) => ({
  id: u.id,
  user: u.username,
  name: u.nickname || u.username,
  QQ: u.qq || '',
  email: u.email || '',
  coin: Number(u.coin) || 0,
  autograph: u.autograph || '',
  join: unix(u.created_at),
  vip: strBool(isVip(u)),
  viptime: u.vip_expires_at ? unix(u.vip_expires_at) : 0,
  ban: strBool(isBanned(u)),
  bantime: u.banned_until ? unix(u.banned_until) : 0,
  status: u.status,
})

async function findUser(appId, p) {
  const key = S(p.user) || S(p.username) || S(p.id)
  if (!key) return null
  const q = db('app_users').where({ app_id: appId })
  const row = await q.where((b) => b.where('username', key).orWhere('id', key)).first()
  return row || null
}

export default function register(app) {
  /* 列表 */
  const listHandler = async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res

    const page = Math.max(1, Number(p.page) || 1)
    const limit = Math.min(100, Math.max(1, Number(p.limit || p.pageSize) || 20))
    const kw = S(p.keyword) || S(p.search)

    const base = () => {
      const q = db('app_users').where({ app_id: s.app.id })
      if (kw) {
        q.where((b) =>
          b.where('username', 'like', `%${kw}%`).orWhere('nickname', 'like', `%${kw}%`).orWhere('email', 'like', `%${kw}%`),
        )
      }
      return q
    }

    const totalRow = await base().count({ n: '*' }).first()
    const rows = await base().orderBy('created_at', 'desc').limit(limit).offset((page - 1) * limit)

    const all = await db('app_users').where({ app_id: s.app.id })
    const stats = {
      total: all.length,
      vip: all.filter(isVip).length,
      banned: all.filter(isBanned).length,
      coin: all.reduce((n, u) => n + (Number(u.coin) || 0), 0),
    }

    return ok('获取成功', { list: rows.map(userView), total: Number(totalRow?.n || 0), page, limit, stats })
  }

  route(app, '/admin/api/user_list', listHandler)
  route(app, '/admin/api/user_search', listHandler)

  /* 详情 */
  route(app, '/admin/api/user_query_details', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const u = await findUser(s.app.id, p)
    if (!u) return fail('用户不存在')

    const coins = await db('app_coins').where({ user_id: u.id }).orderBy('created_at', 'desc').limit(20)
    const orders = await db('shop_orders').where({ user_id: u.id }).orderBy('created_at', 'desc').limit(20)

    return ok('获取成功', {
      user: userView(u),
      coins: coins.map((c) => ({ id: c.id, delta: c.delta, balance: c.balance, type: c.type, memo: c.memo, time: unix(c.created_at) })),
      orders: orders.map((o) => ({
        id: o.id,
        name: o.item_name,
        paid: o.paid,
        time: unix(o.created_at),
        delivered: o.delivered || '',
      })),
    })
  })

  route(app, '/admin/api/user_api_row', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const u = await findUser(s.app.id, p)
    if (!u) return fail('用户不存在')
    return ok('获取成功', { user: userView(u) })
  })

  /* 改资料 */
  route(app, '/admin/api/user_api', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const u = await findUser(s.app.id, p)
    if (!u) return fail('用户不存在')

    const patch = { updated_at: nowStr() }
    if (p.name !== undefined || p.nickname !== undefined) patch.nickname = S(p.name ?? p.nickname).slice(0, 64)
    if (p.email !== undefined) patch.email = S(p.email).slice(0, 160)
    if (p.QQ !== undefined || p.qq !== undefined) patch.qq = S(p.QQ ?? p.qq).slice(0, 32)
    if (p.autograph !== undefined) patch.autograph = S(p.autograph).slice(0, 200)
    if (p.status !== undefined) patch.status = S(p.status) === 'disabled' ? 'disabled' : 'active'
    if (Object.keys(patch).length === 1) return fail('没有需要修改的字段')

    await db('app_users').where({ id: u.id }).update(patch)
    return ok('修改成功', { user: userView(await db('app_users').where({ id: u.id }).first()) })
  })

  /* 改会员 */
  route(app, '/admin/api/user_vip', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const u = await findUser(s.app.id, p)
    if (!u) return fail('用户不存在')

    const err = firstError(
      oneOf(S(p.type || 'plus'), ['plus', 'reduce'], '类型'),
      oneOf(S(p.pay || 'd'), ['y', 'm', 'd', 'h'], '单位'),
      positiveInt(p.value, '数量'),
    )
    if (err) return err

    const next =
      S(p.type || 'plus') === 'plus'
        ? vipPlus(u.vip_expires_at, S(p.pay || 'd'), p.value)
        : vipReduce(u.vip_expires_at, S(p.pay || 'd'), p.value)

    await db('app_users').where({ id: u.id }).update({ vip_expires_at: next ? fmt(next) : null, updated_at: nowStr() })
    return ok('修改成功', { vip: strBool(!!next), viptime: next ? unix(next) : 0 })
  })

  /* 封禁 / 解封 */
  route(app, '/admin/api/user_api_ban', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const u = await findUser(s.app.id, p)
    if (!u) return fail('用户不存在')

    const days = Number(p.days ?? p.value ?? 0)
    if (S(p.type) === 'unban' || days <= 0) {
      await db('app_users').where({ id: u.id }).update({ banned_until: null, updated_at: nowStr() })
      return ok('已解封')
    }
    const until = new Date(Date.now() + days * 86400000)
    await db('app_users').where({ id: u.id }).update({ banned_until: fmt(until), updated_at: nowStr() })
    return ok('已封禁', { bantime: unix(until) })
  })

  /* 改金币 */
  route(app, '/admin/api/user_api_coin', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const u = await findUser(s.app.id, p)
    if (!u) return fail('用户不存在')

    const err = firstError(oneOf(S(p.type || 'plus'), ['plus', 'reduce'], '类型'), positiveInt(p.value, '数量'))
    if (err) return err

    const amount = Number(p.value)
    if (S(p.type || 'plus') === 'plus') {
      const balance = await addCoin(db, {
        app: s.app,
        userId: u.id,
        delta: amount,
        type: 'admin',
        memo: `站长 ${s.boss.username} 增加`,
      })
      return ok('增加成功', { coin: balance })
    }
    const balance = await spendCoin(db, {
      app: s.app,
      userId: u.id,
      amount,
      type: 'admin',
      memo: `站长 ${s.boss.username} 扣除`,
    })
    if (balance === null) return fail('该用户金币不足')
    return ok('扣除成功', { coin: balance })
  })

  /* 删除用户 */
  route(app, '/admin/api/user_api_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const u = await findUser(s.app.id, p)
    if (!u) return fail('用户不存在')

    await db.transaction(async (trx) => {
      await trx('app_coins').where({ user_id: u.id }).del()
      await trx('shop_orders').where({ user_id: u.id }).del()
      await trx('feedbacks').where({ app_id: s.app.id, user_id: u.id }).update({ user_id: null })
      await trx('app_users').where({ id: u.id }).del()
    })
    return ok('删除成功')
  })

  /* 清空全部用户 */
  route(app, '/admin/api/user_whole_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    await db.transaction(async (trx) => {
      const users = await trx('app_users').where({ app_id: s.app.id }).select('id')
      const ids = users.map((u) => u.id)
      if (ids.length) {
        await trx('app_coins').whereIn('user_id', ids).del()
        await trx('shop_orders').whereIn('user_id', ids).del()
      }
      await trx('app_users').where({ app_id: s.app.id }).del()
      await trx('stats').where({ app_id: s.app.id }).where('kind', 'register').del()
    })
    return ok('已清空')
  })
}
