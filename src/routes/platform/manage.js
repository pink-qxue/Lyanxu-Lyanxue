import bcrypt from 'bcryptjs'
import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, fmt, unix, today, addDays, asDate, isFuture } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requirePlatform, requireOwner, clientIp, log, platformView } from './guard.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * 平台后台 · 总览 / 站长 / 应用 / 终端用户
 *
 * 平台视角是「跨站长」的：
 *   站长    —— 注册、启停、重置密码、调整会员、下发公告
 *   应用    —— 全平台所有应用，可冻结 / 改名 / 迁移归属 / 删除
 *   终端用户 —— 全平台所有 app_users，可按应用筛、可封禁
 */

const n = (v) => Number(v) || 0
const page = (v) => Math.max(1, Number(v) || 1)
const size = (v) => Math.min(200, Math.max(1, Number(v) || 20))
const like = (v) => `%${String(v).replace(/[%_]/g, (m) => '\\' + m)}%`

const spread = (rows, key = 'n') => rows.reduce((s, r) => s + n(r[key]), 0)
const mapCount = (rows, key) => Object.fromEntries(rows.map((r) => [String(r.k), n(r.n)]))

export default function register(app) {
  /* ------------------------------------------------------------------ *
   * 总览
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/overview', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const [bossN, bossActive, bossFrozen, bossNewToday, appN, appFrozen, userN, userNewToday, coinSum, paySum, feedbackN, forumN] =
      await Promise.all([
        db('admin').count({ n: '*' }).first(),
        db('admin').where({ status: 'active' }).count({ n: '*' }).first(),
        db('admin').where({ status: 'disabled' }).count({ n: '*' }).first(),
        db('admin').where('created_at', '>=', today()).count({ n: '*' }).first(),
        db('api_apps').count({ n: '*' }).first(),
        db('api_apps').where({ platform_status: 'frozen' }).count({ n: '*' }).first(),
        db('app_users').count({ n: '*' }).first(),
        db('app_users').where('created_at', '>=', today()).count({ n: '*' }).first(),
        db('app_coins').sum({ s: 'delta' }).first(),
        db('pay_orders').where({ status: 'paid' }).sum({ s: 'money_fen' }).first(),
        db('feedbacks').count({ n: '*' }).first(),
        db('forum_posts').whereNot('status', 'deleted').count({ n: '*' }).first(),
      ])

    // 近 14 天新增趋势（站长 / 终端用户）
    const since = `${addDays(new Date(), -13).getFullYear()}-${String(addDays(new Date(), -13).getMonth() + 1).padStart(2, '0')}-${String(addDays(new Date(), -13).getDate()).padStart(2, '0')}`
    const bossTrend = await db('admin').where('created_at', '>=', since).select('created_at')
    const userTrend = await db('app_users').where('created_at', '>=', since).select('created_at')
    const days = []
    for (let i = 13; i >= 0; i--) {
      const d = addDays(new Date(), -i)
      days.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
    }
    const bucket = (rows) => {
      const m = Object.fromEntries(days.map((d) => [d, 0]))
      for (const r of rows) {
        const k = String(r.created_at || '').slice(0, 10)
        if (k in m) m[k]++
      }
      return days.map((d) => m[d])
    }

    // 应用数 top 站长
    const appPerBoss = await db('api_apps').select('admin_id').count({ n: '*' }).groupBy('admin_id')
    const perMap = mapCount(appPerBoss.map((r) => ({ k: r.admin_id, n: r.n })))
    const bosses = await db('admin').orderBy('created_at', 'asc')
    const topBoss = bosses
      .map((b) => ({ id: b.id, username: b.username, apps: perMap[b.id] || 0, status: b.status }))
      .sort((x, y) => y.apps - x.apps)
      .slice(0, 6)

    const latestBoss = await db('admin').orderBy('created_at', 'desc').limit(6)
    const latestApps = await db('api_apps').orderBy('created_at', 'desc').limit(6)

    return ok('获取成功', {
      stats: {
        bosses: n(bossN.n),
        bosses_active: n(bossActive.n),
        bosses_frozen: n(bossFrozen.n),
        bosses_today: n(bossNewToday.n),
        apps: n(appN.n),
        apps_frozen: n(appFrozen.n),
        users: n(userN.n),
        users_today: n(userNewToday.n),
        coins: n(coinSum?.s),
        revenue: Math.round(n(paySum?.s)) / 100,
        feedbacks: n(feedbackN.n),
        posts: n(forumN.n),
      },
      trend: { days: days.map((d) => d.slice(5)), bosses: bucket(bossTrend), users: bucket(userTrend) },
      top_boss: topBoss,
      latest_boss: latestBoss.map((b) => ({
        id: b.id,
        username: b.username,
        email: b.email || '',
        status: b.status,
        time: unix(b.created_at),
      })),
      latest_apps: latestApps.map((x) => ({
        id: x.id,
        appid: x.appid,
        name: x.name,
        status: x.platform_status || 'normal',
        time: unix(x.created_at),
      })),
    })
  })

  /* ------------------------------------------------------------------ *
   * 站长列表
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/boss_list', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const kw = S(p.keyword)
    const status = S(p.status)
    const pg = page(p.page)
    const ps = size(p.size)

    const base = () => {
      const q = db('admin')
      if (kw) q.where((b) => b.where('username', 'like', like(kw)).orWhere('email', 'like', like(kw)).orWhere('qq', 'like', like(kw)))
      if (status === 'active' || status === 'disabled') q.where({ status })
      return q
    }

    const total = await base().count({ n: '*' }).first()
    const rows = await base()
      .orderBy('created_at', 'desc')
      .limit(ps)
      .offset((pg - 1) * ps)

    const ids = rows.map((r) => r.id)
    const appCount = ids.length
      ? mapCount(
          await db('api_apps').whereIn('admin_id', ids).select('admin_id as k').count({ n: '*' }).groupBy('admin_id'),
        )
      : {}
    // 站长会员在 admin 表上（vip_expires_at），不在应用上
    const vipCount = Object.fromEntries(rows.filter((r) => isFuture(r.vip_expires_at)).map((r) => [r.id, 1]))

    return ok('获取成功', {
      total: n(total.n),
      page: pg,
      size: ps,
      list: rows.map((r) => ({
        id: r.id,
        username: r.username,
        email: r.email || '',
        qq: r.qq || '',
        status: r.status,
        vip: strBool(!!r.vip_expires_at && asDate(r.vip_expires_at)?.getTime() > Date.now()),
        vip_time: r.vip_expires_at ? unix(r.vip_expires_at) : 0,
        apps: appCount[r.id] || 0,
        member: vipCount[r.id] ? 'true' : 'false',
        created: unix(r.created_at),
      })),
    })
  })

  /* 站长详情（含应用、终端用户数、最近动作） */
  route(app, '/platform/api/boss_details', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id) || S(p.boss_id)
    if (!id) return fail('缺少站长 id')

    const boss = await db('admin').where({ id }).first()
    if (!boss) return fail('站长不存在')

    const apps = await db('api_apps').where({ admin_id: id }).orderBy('created_at', 'asc')
    const appIds = apps.map((x) => x.id)
    const users = appIds.length ? await db('app_users').whereIn('app_id', appIds).count({ n: '*' }).first() : { n: 0 }
    const userToday = appIds.length
      ? await db('app_users').whereIn('app_id', appIds).where('created_at', '>=', today()).count({ n: '*' }).first()
      : { n: 0 }
    const coins = appIds.length ? await db('app_coins').whereIn('app_id', appIds).sum({ s: 'delta' }).first() : { s: 0 }
    // 支付订单是「站长充值会员/金币」，挂在 admin_id 上，金额存的是分
    const revenueRow = await db('pay_orders').where({ admin_id: id, status: 'paid' }).sum({ s: 'money_fen' }).first()
    const posts = appIds.length
      ? await db('forum_posts').whereIn('app_id', appIds).whereNot('status', 'deleted').count({ n: '*' }).first()
      : { n: 0 }
    const feedbacks = appIds.length ? await db('feedbacks').whereIn('app_id', appIds).count({ n: '*' }).first() : { n: 0 }

    return ok('获取成功', {
      boss: {
        id: boss.id,
        username: boss.username,
        email: boss.email || '',
        qq: boss.qq || '',
        status: boss.status,
        vip_time: boss.vip_expires_at ? unix(boss.vip_expires_at) : 0,
        created: unix(boss.created_at),
        updated: unix(boss.updated_at),
      },
      apps: apps.map((x) => ({
        id: x.id,
        appid: x.appid,
        name: x.name,
        status: x.platform_status || 'normal',
        reason: x.freeze_reason || '',
        created: unix(x.created_at),
      })),
      stats: {
        apps: apps.length,
        users: n(users?.n),
        users_today: n(userToday?.n),
        coins: n(coins?.s),
        revenue: Math.round(n(revenueRow?.s)) / 100,
        posts: n(posts?.n),
        feedbacks: n(feedbacks?.n),
      },
    })
  })

  /* 启用 / 禁用站长 */
  route(app, '/platform/api/boss_update', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    if (!id) return fail('缺少站长 id')
    const boss = await db('admin').where({ id }).first()
    if (!boss) return fail('站长不存在')

    const patch = { updated_at: nowStr() }
    if (S(p.status)) patch.status = S(p.status) === 'disabled' ? 'disabled' : 'active'
    if (S(p.email) || p.email === '') patch.email = S(p.email)
    if (S(p.qq) || p.qq === '') patch.qq = S(p.qq)
    await db('admin').where({ id }).update(patch)

    await log(a.admin, patch.status === 'disabled' ? 'boss.freeze' : 'boss.update', {
      type: 'boss',
      id,
      name: boss.username,
      detail: S(p.reason) || JSON.stringify(Object.keys(patch)),
      ip: clientIp(request),
    })
    return ok('已更新')
  })

  /* 重置站长密码 */
  route(app, '/platform/api/boss_password', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    const pass = S(p.password)
    if (!id || !pass) return fail('缺少站长 id 或新密码')
    if (pass.length < 6) return fail('密码不能少于 6 位')
    const boss = await db('admin').where({ id }).first()
    if (!boss) return fail('站长不存在')

    await db('admin').where({ id }).update({ password_hash: await bcrypt.hash(pass, 10), updated_at: nowStr() })
    await log(a.admin, 'boss.password', { type: 'boss', id, name: boss.username, detail: '重置密码', ip: clientIp(request) })
    return ok('密码已重置')
  })

  /* 调整站长会员时长（天，可负） */
  route(app, '/platform/api/boss_vip', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    const days = Math.trunc(Number(p.days) || 0)
    if (!id) return fail('缺少站长 id')
    if (!days) return fail('天数不能为 0')
    const boss = await db('admin').where({ id }).first()
    if (!boss) return fail('站长不存在')

    const cur = asDate(boss.vip_expires_at)
    const from = cur && cur.getTime() > Date.now() ? cur : new Date()
    let next = new Date(from.getTime() + days * 86400000)
    if (days < 0 && next.getTime() <= Date.now()) next = null

    await db('admin').where({ id }).update({ vip_expires_at: next ? fmt(next) : null, updated_at: nowStr() })
    await log(a.admin, 'boss.vip', { type: 'boss', id, name: boss.username, detail: `${days > 0 ? '+' : ''}${days} 天`, ip: clientIp(request) })
    return ok(days > 0 ? `已延长 ${days} 天` : `已扣减 ${-days} 天`)
  })

  /* 新建站长（平台代开号） */
  route(app, '/platform/api/boss_create', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const err = firstError(
      requireFields(p, [
        ['username', '账号'],
        ['password', '密码'],
      ]),
      maxLen(p.username, 64, '账号'),
    )
    if (err) return err

    const username = S(p.username)
    if (!/^[\w.@-]{3,64}$/.test(username)) return fail('账号只能包含字母、数字、下划线，3~64 位')
    if (S(p.password).length < 6) return fail('密码不能少于 6 位')
    if (await db('admin').where({ username }).first('id')) return fail('该账号已注册')

    const id = uuid()
    await db('admin').insert({
      id,
      username,
      password_hash: await bcrypt.hash(S(p.password), 10),
      email: S(p.email),
      qq: S(p.qq),
      vip_expires_at: null,
      status: 'active',
      created_at: nowStr(),
      updated_at: nowStr(),
    })
    await log(a.admin, 'boss.create', { type: 'boss', id, name: username, detail: '平台代建站长', ip: clientIp(request) })
    return ok('创建成功', { id })
  })

  /* 删除站长（连带其名下应用与数据） */
  route(app, '/platform/api/boss_delete', async (p, request) => {
    const ao = await requireOwner(request)
    if (!ao.ok) return ao.res
    const id = S(p.id)
    if (!id) return fail('缺少站长 id')
    const boss = await db('admin').where({ id }).first()
    if (!boss) return fail('站长不存在')

    const apps = await db('api_apps').where({ admin_id: id }).select('id')
    const appIds = apps.map((x) => x.id)
    await db.transaction(async (trx) => {
      if (appIds.length) {
        const users = await trx('app_users').whereIn('app_id', appIds).select('id')
        const uids = users.map((u) => u.id)
        if (uids.length) {
          await trx('app_coins').whereIn('user_id', uids).del()
          await trx('shop_orders').whereIn('user_id', uids).del()
        }
        await Promise.all([
          trx('app_coins').whereIn('app_id', appIds).del(),
          trx('shop_orders').whereIn('app_id', appIds).del(),
          trx('app_users').whereIn('app_id', appIds).del(),
          trx('shop_items').whereIn('app_id', appIds).del(),
          trx('redeem_codes').whereIn('app_id', appIds).whereNot({ scope: 'platform' }).del(),
          trx('documents').whereIn('app_id', appIds).del(),
          trx('feedbacks').whereIn('app_id', appIds).del(),
          trx('releases').whereIn('app_id', appIds).del(),
          trx('notices').whereIn('app_id', appIds).del(),
          trx('stats').whereIn('app_id', appIds).del(),
          trx('verify_codes').whereIn('app_id', appIds).del(),
          trx('forum_likes').whereIn('app_id', appIds).del(),
          trx('forum_replies').whereIn('app_id', appIds).del(),
          trx('forum_posts').whereIn('app_id', appIds).del(),
          trx('forum_boards').whereIn('app_id', appIds).del(),
        ])
        await trx('api_apps').whereIn('id', appIds).del()
      }
      await trx('admin').where({ id }).del()
    })

    await log(ao.admin, 'boss.delete', { type: 'boss', id, name: boss.username, detail: `删除站长及其 ${appIds.length} 个应用`, ip: clientIp(request) })
    return ok('已删除站长及其名下数据')
  })

  /* ------------------------------------------------------------------ *
   * 应用列表（全平台）
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/app_list', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const kw = S(p.keyword)
    const bossId = S(p.boss_id)
    const status = S(p.status)
    const pg = page(p.page)
    const ps = size(p.size)

    const base = () => {
      const q = db('api_apps')
      if (kw) q.where((b) => b.where('appid', 'like', like(kw)).orWhere('name', 'like', like(kw)))
      if (bossId) q.where({ admin_id: bossId })
      if (status === 'normal' || status === 'frozen') q.where({ platform_status: status })
      return q
    }

    const total = await base().count({ n: '*' }).first()
    const rows = await base().orderBy('created_at', 'desc').limit(ps).offset((pg - 1) * ps)

    const ids = rows.map((r) => r.id)
    const users = ids.length ? mapCount(await db('app_users').whereIn('app_id', ids).select('app_id as k').count({ n: '*' }).groupBy('app_id')) : {}
    const posts = ids.length
      ? mapCount(await db('forum_posts').whereIn('app_id', ids).whereNot('status', 'deleted').select('app_id as k').count({ n: '*' }).groupBy('app_id'))
      : {}

    const owners = rows.length ? await db('admin').whereIn('id', rows.map((r) => r.admin_id)) : []
    const ownerName = Object.fromEntries(owners.map((o) => [o.id, o.username]))

    return ok('获取成功', {
      total: n(total.n),
      page: pg,
      size: ps,
      list: rows.map((r) => ({
        id: r.id,
        appid: r.appid,
        name: r.name,
        boss_id: r.admin_id,
        boss: ownerName[r.admin_id] || '（已删除）',
        status: r.platform_status || 'normal',
        reason: r.freeze_reason || '',
        users: users[r.id] || 0,
        posts: posts[r.id] || 0,
        created: unix(r.created_at),
      })),
    })
  })

  /* 冻结 / 解冻 / 改名 */
  route(app, '/platform/api/app_update', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    if (!id) return fail('缺少应用 id')
    const row = await db('api_apps').where({ id }).first()
    if (!row) return fail('应用不存在')

    const patch = { updated_at: nowStr() }
    if (S(p.status)) {
      patch.platform_status = S(p.status) === 'frozen' ? 'frozen' : 'normal'
      patch.freeze_reason = patch.platform_status === 'frozen' ? S(p.reason) || '违反平台规则' : ''
    }
    if (S(p.name)) patch.name = S(p.name).slice(0, 120)
    await db('api_apps').where({ id }).update(patch)

    await log(a.admin, patch.platform_status === 'frozen' ? 'app.freeze' : patch.platform_status === 'normal' ? 'app.unfreeze' : 'app.update', {
      type: 'app',
      id,
      name: row.appid,
      detail: patch.freeze_reason || JSON.stringify(Object.keys(patch)),
      ip: clientIp(request),
    })
    return ok('已更新')
  })

  /* 迁移应用归属（换站长） */
  route(app, '/platform/api/app_transfer', async (p, request) => {
    const ao = await requireOwner(request)
    if (!ao.ok) return ao.res
    const id = S(p.id)
    const target = S(p.boss_id) || S(p.username)
    if (!id || !target) return fail('缺少应用或目标站长')

    const row = await db('api_apps').where({ id }).first()
    if (!row) return fail('应用不存在')
    const boss = await db('admin').where((b) => b.where({ id: target }).orWhere({ username: target })).first()
    if (!boss) return fail('目标站长不存在')

    await db('api_apps').where({ id }).update({ admin_id: boss.id, updated_at: nowStr() })
    await log(ao.admin, 'app.transfer', { type: 'app', id, name: row.appid, detail: `迁移到 ${boss.username}`, ip: clientIp(request) })
    return ok(`已迁移到 ${boss.username}`)
  })

  /* 删除应用（连带应用内数据） */
  route(app, '/platform/api/app_delete', async (p, request) => {
    const ao = await requireOwner(request)
    if (!ao.ok) return ao.res
    const id = S(p.id)
    if (!id) return fail('缺少应用 id')
    const row = await db('api_apps').where({ id }).first()
    if (!row) return fail('应用不存在')

    await db.transaction(async (trx) => {
      const users = await trx('app_users').where({ app_id: id }).select('id')
      const uids = users.map((u) => u.id)
      if (uids.length) {
        await trx('app_coins').whereIn('user_id', uids).del()
        await trx('shop_orders').whereIn('user_id', uids).del()
      }
      await Promise.all([
        trx('app_coins').where({ app_id: id }).del(),
        trx('shop_orders').where({ app_id: id }).del(),
        trx('app_users').where({ app_id: id }).del(),
        trx('shop_items').where({ app_id: id }).del(),
        trx('redeem_codes').where({ app_id: id }).whereNot({ scope: 'platform' }).del(),
        trx('documents').where({ app_id: id }).del(),
        trx('feedbacks').where({ app_id: id }).del(),
        trx('releases').where({ app_id: id }).del(),
        trx('notices').where({ app_id: id }).del(),
        trx('stats').where({ app_id: id }).del(),
        trx('verify_codes').where({ app_id: id }).del(),
        trx('forum_likes').where({ app_id: id }).del(),
        trx('forum_replies').where({ app_id: id }).del(),
        trx('forum_posts').where({ app_id: id }).del(),
        trx('forum_boards').where({ app_id: id }).del(),
      ])
      await trx('api_apps').where({ id }).del()
    })
    await log(ao.admin, 'app.delete', { type: 'app', id, name: row.appid, detail: '平台删除应用', ip: clientIp(request) })
    return ok('已删除应用')
  })

  /* ------------------------------------------------------------------ *
   * 终端用户（全平台）
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/user_list', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const kw = S(p.keyword)
    const appid = S(p.appid)
    const pg = page(p.page)
    const ps = size(p.size)

    const base = () => {
      const q = db('app_users')
      if (kw) q.where('username', 'like', like(kw))
      if (appid) {
        q.where('app_id', db('api_apps').where({ appid }).select('id'))
      }
      return q
    }

    const total = await base().count({ n: '*' }).first()
    const rows = await base().orderBy('created_at', 'desc').limit(ps).offset((pg - 1) * ps)
    let appName = {}
    if (appid) {
      const one = await db('api_apps').where({ appid }).first()
      if (one) appName = { [one.id]: `${one.name}（${one.appid}）` }
    } else {
      const ids = [...new Set(rows.map((r) => r.app_id))]
      const apps = ids.length ? await db('api_apps').whereIn('id', ids) : []
      appName = Object.fromEntries(apps.map((x) => [x.id, `${x.name}（${x.appid}）`]))
    }

    return ok('获取成功', {
      total: n(total.n),
      page: pg,
      size: ps,
      list: rows.map((r) => ({
        id: r.id,
        username: r.username,
        app_id: r.app_id,
        app: appName[r.app_id] || '',
        coins: n(r.coin),
        vip: r.vip_expires_at ? strBool(asDate(r.vip_expires_at)?.getTime() > Date.now()) : 'false',
        status: r.status || 'active',
        created: unix(r.created_at),
      })),
    })
  })

  /* 封禁 / 解封终端用户 */
  route(app, '/platform/api/user_update', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    if (!id) return fail('缺少用户 id')
    const row = await db('app_users').where({ id }).first()
    if (!row) return fail('用户不存在')

    const status = S(p.status) === 'banned' ? 'banned' : 'active'
    await db('app_users').where({ id }).update({ status })
    await log(a.admin, status === 'banned' ? 'user.ban' : 'user.unban', {
      type: 'user',
      id,
      name: row.username,
      detail: S(p.reason),
      ip: clientIp(request),
    })
    return ok(status === 'banned' ? '已封禁' : '已解封')
  })

  /* ------------------------------------------------------------------ *
   * 平台设置
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/platform_admins', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const rows = await db('platform_admins').orderBy('created_at', 'asc')
    return ok('获取成功', { list: rows.map(platformView), me: platformView(a.admin) })
  })
}
