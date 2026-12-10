import db from '../../db.js'
import { fail } from '../../core/response.js'
import { bearer, verifyToken } from '../../core/token.js'
import { nowStr } from '../../core/time.js'
import { uuid } from '../../core/ids.js'

/**
 * 平台后台鉴权（最终管理员）
 *
 * 与站长层完全隔离：
 *   - 令牌必须是 scope='platform'
 *   - 身份来自 platform_admins 表，而不是 admin 表
 *   - 平台令牌拿去调站长接口会被 requireBoss 拒绝，反之亦然
 */

export async function currentPlatform(request) {
  const payload = verifyToken(bearer(request))
  if (!payload?.id) return null
  if (payload.scope !== 'platform') return null

  /* 站长账号兼平台管理员：令牌带 src='admin'，身份回 admin 表取（密码与站长端同一份） */
  if (payload.src === 'admin') {
    const boss = await db('admin').where({ id: payload.id }).first()
    if (!boss || boss.status !== 'active' || !Number(boss.is_platform)) return null
    return {
      id: boss.id,
      username: boss.username,
      nickname: boss.username,
      email: boss.email || '',
      role: 'owner',
      status: boss.status,
      src: 'admin',
      last_login_at: boss.updated_at || '',
      last_login_ip: '',
      created_at: boss.created_at,
    }
  }

  const row = await db('platform_admins').where({ id: payload.id }).first()
  if (!row || row.status !== 'active') return null
  return row
}

export async function requirePlatform(request) {
  const admin = await currentPlatform(request)
  if (!admin) return { ok: false, res: fail('平台登录状态已失效，请重新登录') }
  return { ok: true, admin }
}

/** 只有 owner 能做的事（增删平台管理员等） */
export async function requireOwner(request) {
  const a = await requirePlatform(request)
  if (!a.ok) return a
  if (a.admin.role !== 'owner') return { ok: false, res: fail('只有超级管理员可以执行该操作') }
  return a
}

export const platformView = (r) => ({
  id: r.id,
  username: r.username,
  nickname: r.nickname || '',
  email: r.email || '',
  role: r.role || 'owner',
  status: r.status || 'active',
  last_login_at: r.last_login_at ? String(r.last_login_at) : '',
  last_login_ip: r.last_login_ip || '',
  created_at: String(r.created_at || ''),
})

/** 客户端 IP（信任 1 层代理，宝塔前面多半还有一层 nginx） */
export const clientIp = (request) =>
  String(request?.headers?.['x-forwarded-for'] || '').split(',')[0].trim() ||
  String(request?.ip || '') ||
  ''

/** 写一条平台日志（失败不影响主流程） */
export async function log(admin, action, { type = '', id = '', name = '', detail = '', ip = '' } = {}) {
  try {
    await db('platform_logs').insert({
      id: uuid(),
      actor_id: admin?.id || '',
      actor_name: admin?.nickname || admin?.username || 'system',
      action,
      target_type: type,
      target_id: String(id || ''),
      target_name: String(name || '').slice(0, 160),
      detail: String(detail || '').slice(0, 500),
      ip,
      created_at: nowStr(),
    })
  } catch {
    /* 日志失败不阻断业务 */
  }
}
