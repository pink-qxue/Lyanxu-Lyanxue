import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, fmt, unix } from '../../core/time.js'
import { uuid, randomRedeemCode } from '../../core/ids.js'
import { requirePlatform, clientIp, log } from './guard.js'
import { requireFields, oneOf, positiveInt, firstError, S } from '../../core/validate.js'

/**
 * 平台后台 · 卡密（全站）
 *
 * 两种卡密：
 *   scope=app      应用卡密 —— 发给某个应用的终端用户（金币 / 会员天数）
 *   scope=platform 平台卡密 —— 发给站长，站长在自己后台兑换成会员时长
 *
 * 站长只能管自己应用下的卡密；平台管理员要能跨应用看和发，
 * 所以这里按 appid 维度收口：列表可全站聚合，生成 / 作废必须指定应用。
 * 平台卡密不属任何应用，挂在平台本体应用（demo0001）下做宿主。
 */

const n = (v) => Number(v) || 0
const pg = (v) => Math.max(1, Number(v) || 1)
const size = (v) => Math.min(200, Math.max(1, Number(v) || 20))

const view = (r) => ({
  id: r.id,
  app_id: r.app_id,
  app: r.app_name ? `${r.app_name}（${r.appid}）` : '',
  appid: r.appid || '',
  code: r.code,
  kind: r.kind,
  scope: r.scope || 'app',
  amount: n(r.amount),
  status: r.status,
  batch: r.batch_no || '',
  note: r.note || '',
  used_by: r.used_by_name || '',
  used_at: r.used_at ? unix(r.used_at) : 0,
  expires: r.expires_at ? unix(r.expires_at) : 0,
  created: unix(r.created_at),
})

/** appid → 应用行（找不到给 null） */
async function appOf(appid) {
  if (!appid) return null
  return db('api_apps').where({ appid }).first()
}

/** 平台卡密的宿主应用：平台本体 demo0001 */
async function hostApp() {
  return (await db('api_apps').where({ appid: 'demo0001' }).first()) || (await db('api_apps').orderBy('created_at', 'asc').first())
}

export default function register(app) {
  /* ------------------------------------------------------------------ *
   * 列表（全站 / 按应用）
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/redeem_list', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const appid = S(p.appid)
    const status = S(p.status)
    const kind = S(p.kind)
    const scope = S(p.scope)
    const batch = S(p.batch)
    const kw = S(p.keyword)
    const page = pg(p.page)
    const ps = size(p.size)

    let appRow = null
    if (appid) {
      appRow = await appOf(appid)
      if (!appRow) return fail('应用不存在')
    }

    const base = () => {
      const q = db('redeem_codes as r')
        .leftJoin('api_apps as a', 'a.id', 'r.app_id')
        .leftJoin('app_users as u', 'u.id', 'r.used_by')
        .modify((qq) => {
          if (appRow) qq.where('r.app_id', appRow.id)
          if (scope === 'app' || scope === 'platform') qq.where('r.scope', scope)
          if (status) qq.where('r.status', status)
          if (kind) qq.where('r.kind', kind)
          if (batch) qq.where('r.batch_no', batch)
          if (kw) qq.where('r.code', 'like', `%${kw.replace(/[%_]/g, (m) => '\\' + m)}%`)
        })
      return q
    }

    const totalRow = await base().count({ n: '*' }).first()
    const rows = await base()
      .select(
        'r.*',
        'a.name as app_name',
        'a.appid as appid',
        'u.username as used_by_name',
      )
      .orderBy('r.created_at', 'desc')
      .limit(ps)
      .offset((page - 1) * ps)

    /* 平台卡密的使用者是站长（admin 表），不是 app_users，需要单独查名字 */
    const bossIds = [...new Set(rows.filter((r) => r.scope === 'platform' && r.used_by).map((r) => r.used_by))]
    const bosses = bossIds.length ? await db('admin').whereIn('id', bossIds).select('id', 'username') : []
    const bossName = Object.fromEntries(bosses.map((b) => [b.id, b.username]))
    const list = rows.map((r) =>
      view({ ...r, used_by_name: (r.scope === 'platform' ? bossName[r.used_by] : '') || r.used_by_name || '' }),
    )

    const statQ = () => {
      const q = db('redeem_codes')
      if (appRow) q.where({ app_id: appRow.id })
      if (scope === 'app' || scope === 'platform') q.where({ scope })
      return q
    }
    const stats = {
      total: n((await statQ().count({ n: '*' }).first())?.n),
      unused: n((await statQ().where({ status: 'unused' }).count({ n: '*' }).first())?.n),
      used: n((await statQ().where({ status: 'used' }).count({ n: '*' }).first())?.n),
      revoked: n((await statQ().where({ status: 'revoked' }).count({ n: '*' }).first())?.n),
    }

    return ok('获取成功', {
      total: n(totalRow?.n),
      page,
      size: ps,
      stats,
      list,
    })
  })

  /* ------------------------------------------------------------------ *
   * 批量生成
   *   scope=app      必须指定应用（发给终端用户）
   *   scope=platform 不绑定应用（发给站长兑会员，只有会员天数）
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/redeem_create', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const isPlatform = S(p.scope) === 'platform'

    /* 平台卡密：宿主为平台本体应用，类型固定 vip */
    let appRow
    let kind
    if (isPlatform) {
      const err = firstError(positiveInt(p.amount, '会员天数'))
      if (err) return err
      appRow = await hostApp()
      if (!appRow) return fail('缺少平台宿主应用，请先创建应用')
      kind = 'vip'
    } else {
      const appid = S(p.appid)
      if (!appid) return fail('请先选择应用')
      const err = firstError(
        oneOf(S(p.kind || p.type || 'coin'), ['coin', 'vip'], '类型'),
        positiveInt(p.amount, '面值'),
      )
      if (err) return err
      appRow = await appOf(appid)
      if (!appRow) return fail('应用不存在')
      kind = S(p.kind || p.type || 'coin')
    }

    const count = Math.min(500, Math.max(1, Math.trunc(Number(p.count) || 1)))
    const amount = Math.trunc(Number(p.amount))
    const batch = S(p.batch) || `B${Date.now()}`
    const days = Number(p.expires_days ?? 0)
    const expiresAt = days > 0 ? fmt(new Date(Date.now() + days * 86400000)) : null
    const note = S(p.note).slice(0, 255)

    const codes = []
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomRedeemCode()
        const dup = await db('redeem_codes').where({ app_id: appRow.id, code }).first('id')
        if (dup) continue
        codes.push({
          id: uuid(),
          app_id: appRow.id,
          code,
          batch_no: batch,
          kind,
          amount,
          scope: isPlatform ? 'platform' : 'app',
          status: 'unused',
          note,
          expires_at: expiresAt,
          created_at: nowStr(),
        })
        break
      }
    }
    if (!codes.length) return fail('卡密生成失败，请重试')

    await db('redeem_codes').insert(codes)
    await log(a.admin, 'redeem.create', {
      type: isPlatform ? 'platform' : 'app',
      id: appRow.id,
      name: isPlatform ? '平台会员卡密' : appRow.name,
      detail: `生成 ${codes.length} 张${isPlatform ? '平台会员' : kind} 卡密（面值 ${amount}）`,
      ip: clientIp(request),
    })
    return ok(`已生成 ${codes.length} 张`, { batch, count: codes.length, list: codes.map((c) => c.code) })
  })

  /* ------------------------------------------------------------------ *
   * 作废（单张 / 整批）
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/redeem_revoke', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const id = S(p.id)
    const code = S(p.code)
    const batch = S(p.batch)
    const appid = S(p.appid)

    let q = db('redeem_codes')
    if (id) q = q.where({ id })
    else if (code) {
      if (!appid) return fail('按卡密号作废时需带上 appid')
      const appRow = await appOf(appid)
      if (!appRow) return fail('应用不存在')
      q = q.where({ app_id: appRow.id, code })
    } else if (batch) {
      if (!appid) return fail('按批次作废时需带上 appid')
      const appRow = await appOf(appid)
      if (!appRow) return fail('应用不存在')
      q = q.where({ app_id: appRow.id, batch_no: batch }).where('status', 'unused')
      const n2 = await q.update({ status: 'revoked' })
      await log(a.admin, 'redeem.revoke', { type: 'app', id: appRow.id, name: appRow.name, detail: `作废批次 ${batch}（${n2} 张）`, ip: clientIp(request) })
      return ok(`已作废 ${n2} 张`, { revoked: n2 })
    } else {
      return fail('缺少卡密标识')
    }

    const row = await q.first()
    if (!row) return fail('卡密不存在')
    if (row.status === 'used') return fail('已使用的卡密不能作废')
    await db('redeem_codes').where({ id: row.id }).update({ status: 'revoked' })
    await log(a.admin, 'redeem.revoke', { type: 'redeem', id: row.id, name: row.code, detail: '作废单张卡密', ip: clientIp(request) })
    return ok('已作废')
  })

  /* ------------------------------------------------------------------ *
   * 删除（单张 / 整批 / 全部未使用）
   * ------------------------------------------------------------------ */
  route(app, '/platform/api/redeem_delete', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const id = S(p.id)
    const appid = S(p.appid)
    const batch = S(p.batch)
    const wipe = S(p.all) === 'true'

    if (id) {
      const row = await db('redeem_codes').where({ id }).first()
      if (!row) return fail('卡密不存在')
      if (row.status === 'used') return fail('已使用的卡密不能删除')
      await db('redeem_codes').where({ id }).del()
      await log(a.admin, 'redeem.delete', { type: 'redeem', id, name: row.code, detail: '删除单张卡密', ip: clientIp(request) })
      return ok('已删除')
    }

    if (!appid) return fail('请先选择应用')
    const appRow = await appOf(appid)
    if (!appRow) return fail('应用不存在')

    let q = db('redeem_codes').where({ app_id: appRow.id })
    if (batch) q = q.where({ batch_no: batch })
    if (!wipe) q = q.whereNot({ status: 'used' })
    const n2 = await q.del()
    await log(a.admin, 'redeem.delete', {
      type: 'app',
      id: appRow.id,
      name: appRow.name,
      detail: `删除卡密 ${n2} 张${batch ? `（批次 ${batch}）` : ''}${wipe ? '（含已使用）' : ''}`,
      ip: clientIp(request),
    })
    return ok('已删除', { deleted: n2 })
  })
}
