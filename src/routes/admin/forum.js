import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { requireApp } from './guard.js'
import { route } from '../../core/route.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * 社区管理（管理侧，12 个）
 *
 * 站长在网页端管理社区：
 *   板块：建 / 改 / 删 / 排序
 *   帖子：列表（含隐藏的）、置顶、锁定、隐藏、删除
 *   回复：列表、隐藏、删除
 *   帖子发布：站长也能以「官方」身份发帖
 */

const amp = (n) => Math.max(1, Number(n) || 1)
const asize = (n) => Math.min(100, Math.max(1, Number(n) || 20))

const boardView = (b, extra = {}) => ({
  id: b.id,
  name: b.name,
  intro: b.intro || '',
  icon: b.icon || '',
  sort: Number(b.sort) || 0,
  post_min_role: b.post_min_role || 'all',
  status: b.status || 'open',
  time: unix(b.created_at),
  ...extra,
})

const postView = (r) => ({
  id: r.id,
  board_id: r.board_id,
  board: r.board_name || '',
  title: r.title,
  content: r.content,
  author: r.author_name,
  role: r.author_role,
  user_id: r.user_id || '',
  pinned: strBool(r.pinned),
  locked: strBool(r.locked),
  status: r.status,
  views: Number(r.views) || 0,
  likes: Number(r.likes) || 0,
  replies: Number(r.replies) || 0,
  time: unix(r.created_at),
})

export default function register(app) {
  /* ---------------- 板块 ---------------- */

  /* 板块列表（带帖子数） */
  route(app, '/admin/api/forum_board_list', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res

    const boards = await db('forum_boards').where({ app_id: a.app.id }).orderBy('sort', 'asc').orderBy('created_at', 'asc')
    const counts = await db('forum_posts')
      .where({ app_id: a.app.id })
      .whereNot('status', 'deleted')
      .groupBy('board_id')
      .select('board_id')
      .count({ n: '*' })
    const map = {}
    for (const c of counts) map[c.board_id] = Number(c.n) || 0

    return ok('获取成功', { list: boards.map((b) => boardView(b, { posts: map[b.id] || 0 })) })
  })

  /* 新建板块 */
  route(app, '/admin/api/forum_board_create', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = firstError(requireFields(p, [['name', '板块名称']]), maxLen(p.name, 64, '板块名称'))
    if (err) return err

    const dup = await db('forum_boards').where({ app_id: a.app.id, name: S(p.name) }).first()
    if (dup) return fail('同名板块已存在')

    const id = uuid()
    await db('forum_boards').insert({
      id,
      app_id: a.app.id,
      name: S(p.name),
      intro: S(p.intro),
      icon: S(p.icon).slice(0, 8),
      sort: Number(p.sort) || 100,
      post_min_role: ['all', 'vip', 'admin'].includes(S(p.post_min_role)) ? S(p.post_min_role) : 'all',
      status: 'open',
      created_at: nowStr(),
    })
    return ok('创建成功', { id })
  })

  /* 修改板块 */
  route(app, '/admin/api/forum_board_update', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = requireFields(p, [['id', '板块ID']])
    if (err) return err

    const board = await db('forum_boards').where({ id: S(p.id), app_id: a.app.id }).first()
    if (!board) return fail('板块不存在')

    const patch = {}
    if (p.name !== undefined) {
      const e = firstError(requireFields(p, [['name', '板块名称']]), maxLen(p.name, 64, '板块名称'))
      if (e) return e
      patch.name = S(p.name)
    }
    if (p.intro !== undefined) patch.intro = S(p.intro).slice(0, 255)
    if (p.icon !== undefined) patch.icon = S(p.icon).slice(0, 8)
    if (p.sort !== undefined) patch.sort = Number(p.sort) || 100
    if (p.post_min_role !== undefined && ['all', 'vip', 'admin'].includes(S(p.post_min_role))) {
      patch.post_min_role = S(p.post_min_role)
    }
    if (p.status !== undefined && ['open', 'locked'].includes(S(p.status))) patch.status = S(p.status)
    if (!Object.keys(patch).length) return fail('没有要修改的内容')

    await db('forum_boards').where({ id: board.id }).update(patch)
    return ok('已保存')
  })

  /* 删除板块（连带其下帖子与回复一起软删） */
  route(app, '/admin/api/forum_board_delete', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = requireFields(p, [['id', '板块ID']])
    if (err) return err

    const board = await db('forum_boards').where({ id: S(p.id), app_id: a.app.id }).first()
    if (!board) return fail('板块不存在')

    const posts = await db('forum_posts').where({ app_id: a.app.id, board_id: board.id }).pluck('id')
    if (posts.length) {
      await db('forum_replies').whereIn('post_id', posts).update({ status: 'deleted' })
      await db('forum_posts').whereIn('id', posts).update({ status: 'deleted' })
    }
    await db('forum_boards').where({ id: board.id }).del()
    return ok('已删除', { posts: posts.length })
  })

  /* ---------------- 帖子 ---------------- */

  /* 帖子列表（管理视角：含隐藏/已删） */
  route(app, '/admin/api/forum_post_list', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res

    const page = amp(p.page)
    const size = asize(p.limit || p.size)

    const base = () => {
      const q = db('forum_posts as t')
        .leftJoin('forum_boards as b', 'b.id', 't.board_id')
        .where('t.app_id', a.app.id)

      if (S(p.board_id)) q.where('t.board_id', S(p.board_id))
      if (S(p.status)) q.where('t.status', S(p.status))
      else q.whereNot('t.status', 'deleted')

      const kw = S(p.keyword) || S(p.kw)
      if (kw) {
        q.where((w) => {
          w.where('t.title', 'like', `%${kw}%`)
            .orWhere('t.content', 'like', `%${kw}%`)
            .orWhere('t.author_name', 'like', `%${kw}%`)
        })
      }
      return q
    }

    const totalRow = await base().count({ n: 't.id' }).first()
    const rows = await base()
      .orderBy([{ column: 't.pinned', order: 'desc' }, { column: 't.created_at', order: 'desc' }])
      .offset((page - 1) * size)
      .limit(size)
      .select('t.*', 'b.name as board_name')

    return ok('获取成功', { list: rows.map(postView), total: Number(totalRow?.n) || 0, page, size })
  })

  /* 帖子详情（含全部回复，便于站长审核） */
  route(app, '/admin/api/forum_post_details', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = requireFields(p, [['id', '帖子ID']])
    if (err) return err

    const row = await db('forum_posts as t')
      .leftJoin('forum_boards as b', 'b.id', 't.board_id')
      .where('t.app_id', a.app.id)
      .where('t.id', S(p.id))
      .select('t.*', 'b.name as board_name')
      .first()
    if (!row) return fail('帖子不存在')

    const replies = await db('forum_replies').where({ post_id: row.id }).orderBy('created_at', 'asc')

    return ok('获取成功', {
      post: postView(row),
      replies: replies.map((r) => ({
        id: r.id,
        parent_id: r.parent_id || '',
        author: r.author_name,
        role: r.author_role,
        content: r.content,
        status: r.status,
        time: unix(r.created_at),
      })),
    })
  })

  /* 站长发帖（以官方身份） */
  route(app, '/admin/api/forum_post_create', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = firstError(
      requireFields(p, [
        ['board_id', '板块'],
        ['title', '标题'],
        ['content', '正文'],
      ]),
      maxLen(p.title, 160, '标题'),
      maxLen(p.content, 20000, '正文'),
    )
    if (err) return err

    const board = await db('forum_boards').where({ id: S(p.board_id), app_id: a.app.id }).first()
    if (!board) return fail('板块不存在')

    const id = uuid()
    const now = nowStr()
    await db('forum_posts').insert({
      id,
      app_id: a.app.id,
      board_id: board.id,
      user_id: null,
      author_name: a.boss.username,
      author_role: 'admin',
      title: S(p.title),
      content: S(p.content),
      pinned: S(p.pinned) === 'true' || S(p.pinned) === '1' ? 1 : 0,
      locked: 0,
      status: 'normal',
      views: 0,
      likes: 0,
      replies: 0,
      last_reply_at: now,
      created_at: now,
    })
    return ok('发布成功', { id })
  })

  /* 置顶 / 锁定 / 隐藏（一个接口搞定三个开关） */
  route(app, '/admin/api/forum_post_flag', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = requireFields(p, [['id', '帖子ID']])
    if (err) return err

    const post = await db('forum_posts').where({ id: S(p.id), app_id: a.app.id }).first()
    if (!post) return fail('帖子不存在')

    const patch = {}
    if (p.pinned !== undefined) patch.pinned = S(p.pinned) === 'true' || S(p.pinned) === '1' ? 1 : 0
    if (p.locked !== undefined) patch.locked = S(p.locked) === 'true' || S(p.locked) === '1' ? 1 : 0
    if (p.status !== undefined && ['normal', 'hidden', 'deleted'].includes(S(p.status))) patch.status = S(p.status)
    if (!Object.keys(patch).length) return fail('没有要修改的内容')

    await db('forum_posts').where({ id: post.id }).update(patch)
    return ok('已更新')
  })

  /* 删除帖子（软删） */
  route(app, '/admin/api/forum_post_delete', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = requireFields(p, [['id', '帖子ID']])
    if (err) return err

    const n = await db('forum_posts').where({ id: S(p.id), app_id: a.app.id }).update({ status: 'deleted' })
    return n ? ok('已删除') : fail('帖子不存在')
  })

  /* ---------------- 回复 ---------------- */

  /* 回复列表（可按帖子、按状态过滤） */
  route(app, '/admin/api/forum_reply_list', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res

    const page = amp(p.page)
    const size = asize(p.limit || p.size)

    const base = () => {
      const q = db('forum_replies as r')
        .leftJoin('forum_posts as t', 't.id', 'r.post_id')
        .where('r.app_id', a.app.id)

      if (S(p.post_id)) q.where('r.post_id', S(p.post_id))
      if (S(p.status)) q.where('r.status', S(p.status))
      else q.whereNot('r.status', 'deleted')
      return q
    }

    const totalRow = await base().count({ n: 'r.id' }).first()
    const rows = await base()
      .orderBy('r.created_at', 'desc')
      .offset((page - 1) * size)
      .limit(size)
      .select('r.*', 't.title as post_title')

    return ok('获取成功', {
      list: rows.map((r) => ({
        id: r.id,
        post_id: r.post_id,
        post_title: r.post_title || '',
        parent_id: r.parent_id || '',
        author: r.author_name,
        role: r.author_role,
        content: r.content,
        status: r.status,
        time: unix(r.created_at),
      })),
      total: Number(totalRow?.n) || 0,
      page,
      size,
    })
  })

  /* 站长以「官方」身份回帖（网页端社区管理 → 帖子详情 → 回复） */
  route(app, '/admin/api/forum_reply_create', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = firstError(
      requireFields(p, [
        ['post_id', '帖子ID'],
        ['content', '回复内容'],
      ]),
      maxLen(p.content, 5000, '回复内容'),
    )
    if (err) return err

    const post = await db('forum_posts')
      .where({ id: S(p.post_id), app_id: a.app.id })
      .whereNot('status', 'deleted')
      .first()
    if (!post) return fail('帖子不存在或已删除')
    if (Number(post.locked)) return fail('该帖子已锁定，无法回复')

    const parentId = S(p.parent_id) || null
    if (parentId) {
      const parent = await db('forum_replies').where({ id: parentId, post_id: post.id }).first()
      if (!parent) return fail('要回复的楼层不存在')
    }

    const id = uuid()
    const now = nowStr()
    await db('forum_replies').insert({
      id,
      app_id: a.app.id,
      post_id: post.id,
      parent_id: parentId,
      user_id: null,
      author_name: a.boss.username,
      author_role: 'admin',
      content: S(p.content),
      status: 'normal',
      created_at: now,
    })
    await db('forum_posts')
      .where({ id: post.id })
      .update({ replies: Number(post.replies || 0) + 1, last_reply_at: now })

    return ok('回复成功', { id })
  })

  /* 删除回复（软删，同时修正帖子回复数） */
  route(app, '/admin/api/forum_reply_delete', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res
    const err = requireFields(p, [['id', '回复ID']])
    if (err) return err

    const row = await db('forum_replies').where({ id: S(p.id), app_id: a.app.id }).first()
    if (!row) return fail('回复不存在')
    if (row.status === 'deleted') return ok('已删除')

    await db('forum_replies').where({ id: row.id }).update({ status: 'deleted' })
    await db('forum_posts').where({ id: row.post_id }).decrement('replies', 1)
    return ok('已删除')
  })

  /* 社区概览：给网页端卡片用 */
  route(app, '/admin/api/forum_overview', async (p, request) => {
    const a = await requireApp(request, p)
    if (!a.ok) return a.res

    const [boards, posts, replies, hidden] = await Promise.all([
      db('forum_boards').where({ app_id: a.app.id }).count({ n: '*' }).first(),
      db('forum_posts').where({ app_id: a.app.id }).whereNot('status', 'deleted').count({ n: '*' }).first(),
      db('forum_replies').where({ app_id: a.app.id }).whereNot('status', 'deleted').count({ n: '*' }).first(),
      db('forum_posts').where({ app_id: a.app.id, status: 'hidden' }).count({ n: '*' }).first(),
    ])

    const latest = await db('forum_posts as t')
      .leftJoin('forum_boards as b', 'b.id', 't.board_id')
      .where('t.app_id', a.app.id)
      .whereNot('t.status', 'deleted')
      .orderBy('t.created_at', 'desc')
      .limit(5)
      .select('t.*', 'b.name as board_name')

    return ok('获取成功', {
      boards: Number(boards?.n) || 0,
      posts: Number(posts?.n) || 0,
      replies: Number(replies?.n) || 0,
      hidden: Number(hidden?.n) || 0,
      latest: latest.map(postView),
    })
  })
}
