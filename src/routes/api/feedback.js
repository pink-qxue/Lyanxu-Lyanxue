import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { locateApp, resolveApp, member } from '../../core/scope.js'
import { route } from '../../core/route.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * §5.6 反馈（4 个）
 */

export default function register(app) {
  /* 提交反馈（终端用户） */
  route(app, '/api/feedback_api_send', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = firstError(requireFields(p, [['content', '反馈内容']]), maxLen(p.content, 2000, '反馈内容'))
    if (err) return err

    await db('feedbacks').insert({
      id: uuid(),
      app_id: s.app.id,
      user_id: m.user.id,
      user_name: m.user.username,
      content: S(p.content),
      reply: null,
      status: 'pending',
      created_at: nowStr(),
    })
    return ok('提交成功')
  })

  /* 反馈列表：站长看全部；终端用户看自己的 */
  route(app, '/api/feedback_api_list', async (p) => {
    // 先按站长凭据解析（user/pass 当站长）
    const admin = await resolveApp(p)
    if (admin.ok) {
      const rows = await db('feedbacks').where({ app_id: admin.app.id }).orderBy('created_at', 'desc')
      return ok('获取成功', {
        list: rows.map((r) => ({
          id: r.id,
          user: r.user_name,
          content: r.content,
          time: unix(r.created_at),
          reply: r.reply || '',
          status: r.status,
        })),
      })
    }

    // 再按终端用户解析（本人反馈）
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const rows = await db('feedbacks')
      .where({ app_id: s.app.id, user_id: m.user.id })
      .orderBy('created_at', 'desc')
    return ok('获取成功', {
      list: rows.map((r) => ({
        id: r.id,
        user: r.user_name,
        content: r.content,
        time: unix(r.created_at),
        reply: r.reply || '',
        status: r.status,
      })),
    })
  })

  /* 删除单条：站长可删任意，终端用户只能删自己的 */
  route(app, '/api/feedback_api_delete', async (p) => {
    const err = requireFields(p, [['id', '反馈ID']])
    if (err) return err

    const admin = await resolveApp(p)
    if (admin.ok) {
      const n = await db('feedbacks').where({ id: S(p.id), app_id: admin.app.id }).del()
      return n ? ok('删除成功') : fail('反馈不存在')
    }

    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const n = await db('feedbacks').where({ id: S(p.id), app_id: s.app.id, user_id: m.user.id }).del()
    return n ? ok('删除成功') : fail('反馈不存在')
  })

  /* 清空该应用全部反馈（仅站长） */
  route(app, '/api/feedback_whole_delete', async (p) => {
    const s = await resolveApp(p)
    if (!s.ok) return s.res
    const n = await db('feedbacks').where({ app_id: s.app.id }).del()
    return ok('清空成功', { deleted: n })
  })
}
