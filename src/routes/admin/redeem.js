import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, fmt, unix, vipPlus, isFuture, asDate } from '../../core/time.js'
import { uuid, randomRedeemCode } from '../../core/ids.js'
import { requireApp, requireBoss } from './guard.js'
import { requireFields, positiveInt, oneOf, firstError, S } from '../../core/validate.js'

/**
 * §6.2 卡密管理
 *
 * scope=app      应用卡密：站长发给自己应用下的终端用户（金币 / 会员天数）
 * scope=platform 平台卡密：平台发给站长，站长在这里兑换成自己的会员时长
 */

const view = (r) => ({
  id: r.id,
  code: r.code,
  kind: r.kind,
  amount: Number(r.amount) || 0,
  status: r.status,
  batch: r.batch_no || '',
  note: r.note || '',
  used_at: r.used_at ? unix(r.used_at) : 0,
  expires: r.expires_at ? unix(r.expires_at) : 0,
  created: unix(r.created_at),
})

export default function register(app) {
  /* 批量生成 */
  route(app, '/admin/api/dense_api_establish', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res

    const err = firstError(
      oneOf(S(p.type || p.kind || 'coin'), ['coin', 'vip'], '类型'),
      positiveInt(p.amount, '面值'),
    )
    if (err) return err

    const count = Math.min(500, Math.max(1, Math.trunc(Number(p.count) || 1)))
    const kind = S(p.type || p.kind || 'coin')
    const amount = Math.trunc(Number(p.amount))
    const batch = S(p.batch) || `B${Date.now()}`
    const days = Number(p.expires_days ?? p.expires ?? 0)
    const expiresAt = days > 0 ? fmt(new Date(Date.now() + days * 86400000)) : null
    const note = S(p.note).slice(0, 255)

    const codes = []
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomRedeemCode()
        const dup = await db('redeem_codes').where({ app_id: s.app.id, code }).first('id')
        if (dup) continue
        codes.push({
          id: uuid(),
          app_id: s.app.id,
          code,
          batch_no: batch,
          kind,
          amount,
          scope: 'app',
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
    return ok(`已生成 ${codes.length} 张`, { batch, count: codes.length, list: codes.map((c) => c.code) })
  })

  /* 列表 */
  route(app, '/admin/api/dense_obtain_list', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res

    const page = Math.max(1, Number(p.page) || 1)
    const limit = Math.min(500, Math.max(1, Number(p.limit) || 100))
    const base = () => {
      const q = db('redeem_codes').where({ app_id: s.app.id, scope: 'app' })
      if (S(p.status)) q.where({ status: S(p.status) })
      if (S(p.type) || S(p.kind)) q.where({ kind: S(p.type || p.kind) })
      if (S(p.batch)) q.where({ batch_no: S(p.batch) })
      return q
    }

    const totalRow = await base().count({ n: '*' }).first()
    const rows = await base().orderBy('created_at', 'desc').limit(limit).offset((page - 1) * limit)

    const all = await db('redeem_codes').where({ app_id: s.app.id, scope: 'app' }).select('status')
    const stats = {
      total: all.length,
      unused: all.filter((r) => r.status === 'unused').length,
      used: all.filter((r) => r.status === 'used').length,
    }

    return ok('获取成功', { list: rows.map(view), total: Number(totalRow?.n || 0), stats, page, limit })
  })

  /* 作废单张 */
  route(app, '/admin/api/dense_api_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const key = S(p.id) || S(p.dense) || S(p.code)
    if (!key) return fail('缺少卡密ID')

    const row = await db('redeem_codes')
      .where({ app_id: s.app.id, scope: 'app' })
      .where((q) => q.where('id', key).orWhere('code', key))
      .first()
    if (!row) return fail('卡密不存在')
    if (row.status === 'used') return fail('已使用的卡密不能作废')

    await db('redeem_codes').where({ id: row.id }).update({ status: 'revoked' })
    return ok('已作废')
  })

  /* 清空（默认只清未使用的；只动本应用的卡密，不碰平台卡密） */
  route(app, '/admin/api/dense_whole_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const q = db('redeem_codes').where({ app_id: s.app.id, scope: 'app' })
    if (S(p.all) !== 'true') q.where({ status: 'unused' })
    const n = await q.del()
    return ok('已清空', { deleted: n })
  })

  /* ------------------------------------------------------------------ *
   * 平台卡密 · 站长兑换自己的会员
   * ------------------------------------------------------------------ */

  /** 兑换会员卡密（平台发给站长的那串码） */
  route(app, '/admin/api/vip_redeem', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const boss = auth.boss

    const rawCode = (S(p.code) || S(p.dense)).trim().toUpperCase()
    if (!rawCode) return fail('请输入卡密')

    /* 容错：允许站长粘贴时不带分隔横线 */
    const flat = rawCode.replace(/[^A-Z0-9]/g, '')
    const candidates = [...new Set([rawCode, flat, flat.replace(/(.{4})(?=.)/g, '$1-')])].filter(Boolean)

    const card = await db('redeem_codes').where({ scope: 'platform' }).whereIn('code', candidates).first()
    if (!card) return fail('卡密不存在')
    if (card.status === 'used') return fail('该卡密已被使用')
    if (card.status === 'revoked') return fail('该卡密已作废')
    if (card.expires_at && !isFuture(card.expires_at)) return fail('该卡密已过期')
    if (card.kind !== 'vip') return fail('这不是会员卡密')

    /* 条件更新占位，防并发双花 */
    const affected = await db('redeem_codes')
      .where({ id: card.id, status: 'unused' })
      .update({ status: 'used', used_by: boss.id, used_at: nowStr() })
    if (!affected) return fail('该卡密刚刚已被使用，请换一张')

    try {
      const days = Number(card.amount) || 0
      const next = vipPlus(boss.vip_expires_at, 'd', days)
      await db('admin')
        .where({ id: boss.id })
        .update({ vip_expires_at: next ? fmt(next) : null, updated_at: nowStr() })
      return ok(`兑换成功，会员延长 ${days} 天`, {
        type: 'vip',
        days,
        vip: strBool(!!next && next.getTime() > Date.now()),
        viptime: next ? unix(next) : 0,
      })
    } catch (err) {
      // 到账失败把卡退回未使用，避免站长白损失
      await db('redeem_codes').where({ id: card.id }).update({ status: 'unused', used_by: null, used_at: null })
      throw err
    }
  })

  /** 我兑换过的平台卡密（最近 20 条） */
  route(app, '/admin/api/vip_cards', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res

    const rows = await db('redeem_codes')
      .where({ scope: 'platform', used_by: auth.boss.id })
      .whereNot({ status: 'unused' })
      .orderBy('used_at', 'desc')
      .limit(20)

    return ok('获取成功', {
      vip: strBool(!!auth.boss.vip_expires_at && asDate(auth.boss.vip_expires_at)?.getTime() > Date.now()),
      viptime: auth.boss.vip_expires_at ? unix(auth.boss.vip_expires_at) : 0,
      list: rows.map((r) => ({
        id: r.id,
        code: r.code,
        days: Number(r.amount) || 0,
        used_at: unix(r.used_at),
      })),
    })
  }, ['GET', 'POST'])
}
