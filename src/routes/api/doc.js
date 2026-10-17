import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { locateApp, member, checkKey } from '../../core/scope.js'
import { route } from '../../core/route.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * §5.5 文档（5 个）
 * 注意 dense_obtain_list 是历史命名，实际是「文档列表」
 */

export default function register(app) {
  route(app, '/api/file_api_establish', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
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

  route(app, '/api/dense_obtain_list', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res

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

  route(app, '/api/file_api_modify', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = firstError(
      requireFields(p, [['id', '文档ID']]),
      requireFields(p, [['title', '标题']]),
      maxLen(p.title, 200, '标题'),
    )
    if (err) return err

    const doc = await db('documents').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!doc) return fail('文档不存在')

    await db('documents')
      .where({ id: doc.id })
      .update({ title: S(p.title), content: S(p.content), updated_at: nowStr() })
    return ok('修改成功')
  })

  route(app, '/api/file_api_delete', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const keyErr = checkKey(s.app, p.key)
    if (keyErr) return keyErr
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = requireFields(p, [['id', '文档ID']])
    if (err) return err

    const deleted = await db('documents').where({ id: S(p.id), app_id: s.app.id }).del()
    if (!deleted) return fail('文档不存在')
    return ok('删除成功')
  })

  route(app, '/api/file_api_query', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '文档ID']])
    if (err) return err

    const doc = await db('documents').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!doc) return fail('文档不存在')
    return ok('获取成功', {
      title: doc.title,
      content: doc.content || '',
      time: unix(doc.created_at),
      modify: unix(doc.updated_at),
    })
  })
}
