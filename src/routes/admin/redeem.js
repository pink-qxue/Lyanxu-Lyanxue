import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, fmt, unix } from '../../core/time.js'
import { uuid, randomRedeemCode } from '../../core/ids.js'
import { requireApp } from './guard.js'
import { requireFields, positiveInt, oneOf, firstError, S } from '../../core/validate.js'

/**
 * §6.2 卡密管理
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
      const q = db('redeem_codes').where({ app_id: s.app.id })
      if (S(p.status)) q.where({ status: S(p.status) })
      if (S(p.type) || S(p.kind)) q.where({ kind: S(p.type || p.kind) })
      if (S(p.batch)) q.where({ batch_no: S(p.batch) })
      return q
    }

    const totalRow = await base().count({ n: '*' }).first()
    const rows = await base().orderBy('created_at', 'desc').limit(limit).offset((page - 1) * limit)

    const all = await db('redeem_codes').where({ app_id: s.app.id }).select('status')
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

    const row = await db('redeem_codes').where({ app_id: s.app.id }).where((q) => q.where('id', key).orWhere('code', key)).first()
    if (!row) return fail('卡密不存在')
    if (row.status === 'used') return fail('已使用的卡密不能作废')

    await db('redeem_codes').where({ id: row.id }).update({ status: 'revoked' })
    return ok('已作废')
  })

  /* 清空（默认只清未使用的） */
  route(app, '/admin/api/dense_whole_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const q = db('redeem_codes').where({ app_id: s.app.id })
    if (S(p.all) !== 'true') q.where({ status: 'unused' })
    const n = await q.del()
    return ok('已清空', { deleted: n })
  })
}
