import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireApp } from './guard.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * §6.2 文档 + 反馈管理
 */

export default function register(app) {
  /* ---------------- 文档 ---------------- */
  route(app, '/admin/api/file_obtain_list', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const rows = await db('documents').where({ app_id: s.app.id }).orderBy('created_at', 'desc')
    return ok('获取成功', {
      list: rows.map((r) => ({
        id: r.id,
        title: r.title,
        content: r.content || '',
        time: unix(r.created_at),
        modify: unix(r.updated_at),
      })),
    })
  })

  route(app, '/admin/api/file_api_establish', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = firstError(requireFields(p, [['title', '标题']]), maxLen(p.title, 200, '标题'))
    if (err) return err

    const id = uuid()
    await db('documents').insert({
      id,
      app_id: s.app.id,
      title: S(p.title),
      content: S(p.content),
      created_at: nowStr(),
      updated_at: nowStr(),
    })
    return ok('创建成功', { id })
  })

  route(app, '/admin/api/file_api_modify', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '文档ID']])
    if (err) return err
    const doc = await db('documents').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!doc) return fail('文档不存在')

    await db('documents')
      .where({ id: doc.id })
      .update({ title: S(p.title ?? doc.title), content: S(p.content ?? doc.content), updated_at: nowStr() })
    return ok('修改成功')
  })

  route(app, '/admin/api/file_api_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '文档ID']])
    if (err) return err
    const n = await db('documents').where({ id: S(p.id), app_id: s.app.id }).del()
    return n ? ok('删除成功') : fail('文档不存在')
  })

  route(app, '/admin/api/file_whole_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const n = await db('documents').where({ app_id: s.app.id }).del()
    return ok('已清空', { deleted: n })
  })

  /* ---------------- 反馈 ---------------- */
  route(app, '/admin/api/feedback_api_list', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const limit = Math.min(500, Math.max(1, Number(p.limit) || 100))
    const rows = await db('feedbacks').where({ app_id: s.app.id }).orderBy('created_at', 'desc').limit(limit)
    const pending = await db('feedbacks').where({ app_id: s.app.id, status: 'pending' }).count({ n: '*' }).first()
    return ok('获取成功', {
      pending: Number(pending?.n || 0),
      list: rows.map((r) => ({
        id: r.id,
        user: r.user_name,
        content: r.content,
        reply: r.reply || '',
        status: r.status,
        time: unix(r.created_at),
      })),
    })
  })

  route(app, '/admin/api/feedback_reply', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [
      ['id', '反馈ID'],
      ['reply', '回复内容'],
    ])
    if (err) return err
    const n = await db('feedbacks')
      .where({ id: S(p.id), app_id: s.app.id })
      .update({ reply: S(p.reply).slice(0, 2000), status: 'replied' })
    return n ? ok('回复成功') : fail('反馈不存在')
  })

  route(app, '/admin/api/feedback_api_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '反馈ID']])
    if (err) return err
    const n = await db('feedbacks').where({ id: S(p.id), app_id: s.app.id }).del()
    return n ? ok('删除成功') : fail('反馈不存在')
  })

  route(app, '/admin/api/feedback_whole_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const n = await db('feedbacks').where({ app_id: s.app.id }).del()
    return ok('已清空', { deleted: n })
  })
}
