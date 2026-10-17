import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { locateApp } from '../../core/scope.js'
import { route } from '../../core/route.js'
import { nowStr, today, monthStart, dayStr } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { sendMail, mailReady } from '../../core/mail.js'
import { requireFields, maxLen, oneOf, firstError, S } from '../../core/validate.js'

/**
 * §5.1 公告 / 更新 / 统计（6 个）
 */

export default function register(app) {
  /* 获取公告 */
  route(app, '/api/notice_obtain', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const row = await db('notices').where({ app_id: s.app.id }).orderBy('created_at', 'desc').first()
    return ok('获取成功', { content: row ? row.content : '' })
  })

  /* 获取更新 */
  route(app, '/api/update_obtain', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const row = await db('releases')
      .where({ app_id: s.app.id, is_latest: 1 })
      .orderBy('created_at', 'desc')
      .first()
    return ok('获取成功', {
      edition: row ? row.edition : '',
      link: row ? row.link : '',
      content: row ? row.content || '' : '',
    })
  })

  /* 统计概览 */
  route(app, '/api/statistics_obtain', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const appId = s.app.id
    const t = today()
    const m = monthStart()

    const count = async (kind, mode) => {
      const q = db('stats').where({ app_id: appId, kind })
      if (mode === 'day') q.where('occurred_on', '=', t)
      if (mode === 'month') q.where('occurred_on', '>=', m)
      const row = await q.count({ n: '*' }).first()
      return Number(row?.n || 0)
    }

    const users = await db('app_users').where({ app_id: appId }).count({ n: '*' }).first()

    return ok('获取成功', {
      user: Number(users?.n || 0),
      up: await count('launch'),
      monthstart: await count('launch', 'month'),
      daystart: await count('launch', 'day'),
      monthlyregistration: await count('register', 'month'),
      dayregister: await count('register', 'day'),
      sign: await count('sign', 'day'),
    })
  })

  /* 上报启动 */
  route(app, '/api/statistics_add', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res

    let userId = null
    if (S(p.user) && S(p.user) !== s.boss.username) {
      const u = await db('app_users').where({ app_id: s.app.id, username: S(p.user) }).first('id')
      if (u) userId = u.id
    }

    await db('stats').insert({
      id: uuid(),
      app_id: s.app.id,
      kind: 'launch',
      user_id: userId,
      occurred_on: today(),
      created_at: nowStr(),
    })
    return ok('添加成功')
  })

  /* 统计明细（按天聚合） */
  route(app, '/api/statistics_details', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res

    const type = S(p.type)
    const err = oneOf(type, ['monthstart', 'daystart', 'monthlyregistration', 'dayregister', 'sign'], '类型')
    if (err) return err

    const kind = type === 'sign' ? 'sign' : type.includes('registration') ? 'register' : 'launch'
    const from = type.startsWith('month') ? monthStart() : today()

    const rows = await db('stats')
      .where({ app_id: s.app.id, kind })
      .where('occurred_on', '>=', from)
      .groupBy('occurred_on')
      .select('occurred_on')
      .count({ n: '*' })

    const list = rows
      .map((r) => ({ time: dayStr(r.occurred_on) || String(r.occurred_on).slice(0, 10), data: Number(r.n) }))
      .sort((a, b) => (a.time < b.time ? -1 : 1))

    return ok('获取成功', { list })
  })

  /* 发信（站长给任意邮箱发通知） */
  route(app, '/api/email_send', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const err = firstError(
      requireFields(p, [
        ['email', '收件邮箱'],
        ['title', '邮件标题'],
        ['content', '邮件内容'],
      ]),
      maxLen(p.title, 120, '邮件标题'),
    )
    if (err) return err

    if (!mailReady(s.app)) return fail('站长尚未配置发信邮箱或SMTP服务')

    const r = await sendMail(s.app, {
      to: S(p.email),
      subject: S(p.title),
      html: `<div style="font-family:system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(S(p.content))}</div>`,
      text: S(p.content),
    })
    if (!r.sent && !r.dev) return fail(`发送失败：${r.error || 'SMTP 配置有误'}`)
    return ok('发送成功')
  })
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}
