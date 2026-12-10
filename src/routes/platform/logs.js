import db from '../../db.js'
import { ok } from '../../core/response.js'
import { route } from '../../core/route.js'
import { unix } from '../../core/time.js'
import { requirePlatform } from './guard.js'

/**
 * 平台后台 · 操作日志
 */

const page = (v) => Math.max(1, Number(v) || 1)
const size = (v) => Math.min(200, Math.max(1, Number(v) || 20))
const S = (v) => (v === undefined || v === null ? '' : String(v).trim())

export default function register(app) {
  route(app, '/platform/api/log_list', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res

    const pg = page(p.page)
    const ps = size(p.size)
    const action = S(p.action)
    const kw = S(p.keyword)

    const base = () => {
      const q = db('platform_logs')
      if (action) q.where('action', 'like', `${action}%`)
      if (kw) q.where((b) => b.where('target_name', 'like', `%${kw}%`).orWhere('actor_name', 'like', `%${kw}%`).orWhere('detail', 'like', `%${kw}%`))
      return q
    }

    const total = await base().count({ n: '*' }).first()
    const rows = await base().orderBy('created_at', 'desc').limit(ps).offset((pg - 1) * ps)

    return ok('获取成功', {
      total: Number(total?.n) || 0,
      page: pg,
      size: ps,
      list: rows.map((r) => ({
        id: r.id,
        actor: r.actor_name,
        action: r.action,
        target_type: r.target_type,
        target_id: r.target_id,
        target_name: r.target_name,
        detail: r.detail,
        ip: r.ip,
        time: unix(r.created_at),
      })),
    })
  })

  /** 清空日志（owner） */
  route(app, '/platform/api/log_clear', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    if (a.admin.role !== 'owner') return { code: '-1', msg: '只有超级管理员可以清空日志' }
    await db('platform_logs').del()
    return ok('日志已清空')
  })
}
