import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { locateApp, resolveApp, member } from '../../core/scope.js'
import { route } from '../../core/route.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * §5.9 社区 / 论坛（用户侧，9 个）
 *
 * 与「反馈」的区别：
 *   反馈是单条私信，用户发给站长；
 *   社区是公开讨论区，用户之间可互看、回帖、点赞。
 *
 * 身份：终端用户走 locateApp + member（user + pass）；
 *      站长也可以直接发帖（用 resolveApp 的 backstage/password），
 *      站长发的帖子带 author_role='admin'，前端会显示「官方」标签。
 */

const PAGE_MAX = 50
const clampPage = (v) => Math.max(1, Number(v) || 1)
const clampSize = (v) => Math.min(PAGE_MAX, Math.max(1, Number(v) || 20))

/** 统一的板块输出 */
const boardView = (b, extra = {}) => ({
  id: b.id,
  name: b.name,
  intro: b.intro || '',
  icon: b.icon || '',
  sort: Number(b.sort) || 0,
  post_min_role: b.post_min_role || 'all',
  status: b.status || 'open',
  ...extra,
})

/** 帖子列表项（不含正文，省流量） */
const postView = (r) => ({
  id: r.id,
  board_id: r.board_id,
  board: r.board_name || '',
  title: r.title,
  author: r.author_name,
  role: r.author_role,
  pinned: strBool(r.pinned),
  locked: strBool(r.locked),
  views: Number(r.views) || 0,
  likes: Number(r.likes) || 0,
  replies: Number(r.replies) || 0,
  time: unix(r.created_at),
  last_reply: r.last_reply_at ? unix(r.last_reply_at) : unix(r.created_at),
  excerpt: String(r.content || '').replace(/\s+/g, ' ').slice(0, 90),
})

const replyView = (r) => ({
  id: r.id,
  parent_id: r.parent_id || '',
  author: r.author_name,
  role: r.author_role,
  content: r.content,
  time: unix(r.created_at),
})

/** 解析当前发言者：先试站长，再试终端用户 */
async function speaker(p) {
  const asBoss = await resolveApp(p)
  if (asBoss.ok) {
    return { ok: true, app: asBoss.app, role: 'admin', userId: null, name: asBoss.boss.username }
  }
  const s = await locateApp(p)
  if (!s.ok) return { ok: false, res: s.res }
  const m = await member(s.app, p)
  if (!m.ok) return { ok: false, res: m.res }
  return { ok: true, app: s.app, role: 'user', userId: m.user.id, name: m.user.username, user: m.user }
}

/** 点赞用的唯一身份键 */
const likeKey = (who) => (who.role === 'admin' ? 'admin:' + who.name : 'user:' + who.userId)

export default function register(app) {
  /* ---------------- 板块 ---------------- */

  /* 板块列表（含每版帖子数、最后活跃时间） */
  route(app, '/api/forum_board_list', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res

    const boards = await db('forum_boards').where({ app_id: s.app.id }).orderBy([
      { column: 'sort', order: 'asc' },
      { column: 'created_at', order: 'asc' },
    ])

    const counts = await db('forum_posts')
      .where({ app_id: s.app.id, status: 'normal' })
      .groupBy('board_id')
      .select('board_id')
      .count({ n: '*' })
      .max({ last: 'created_at' })

    const map = {}
    for (const c of counts) map[c.board_id] = { n: Number(c.n) || 0, last: c.last }

    return ok('获取成功', {
      list: boards.map((b) => boardView(b, { posts: map[b.id]?.n || 0, last: map[b.id]?.last ? unix(map[b.id].last) : 0 })),
    })
  })

  /* 帖子列表：可按板块过滤、按关键词搜索、排序 */
  route(app, '/api/forum_post_list', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res

    const page = clampPage(p.page)
    const size = clampSize(p.limit || p.size)
    const sort = S(p.sort) || 'new' // new | hot | reply

    // 条件用「工厂函数」重建，避免 knex query builder 被 clone/clear 反复复用后状态串味
    const base = () => {
      const q = db('forum_posts as p')
        .leftJoin('forum_boards as b', 'b.id', 'p.board_id')
        .where('p.app_id', s.app.id)
        .where('p.status', 'normal')

      if (S(p.board_id)) q.where('p.board_id', S(p.board_id))
      const kw = S(p.keyword) || S(p.kw)
      if (kw) {
        q.where((w) => {
          w.where('p.title', 'like', `%${kw}%`).orWhere('p.content', 'like', `%${kw}%`)
        })
      }
      // 注意：p.user 是终端用户的登录名（凭据），不能当过滤条件用；
      // 按作者筛选要用 p.author，否则用户只能看到自己的帖子。
      if (S(p.author)) q.where('p.author_name', S(p.author))
      return q
    }

    const totalRow = await base().count({ n: 'p.id' }).first()
    const total = Number(totalRow?.n) || 0

    // 排序：置顶永远在最前，其余按所选维度
    const order = [{ column: 'p.pinned', order: 'desc' }]
    if (sort === 'hot') order.push({ column: 'p.likes', order: 'desc' }, { column: 'p.views', order: 'desc' })
    else if (sort === 'reply') order.push({ column: 'p.last_reply_at', order: 'desc' })
    else order.push({ column: 'p.created_at', order: 'desc' })

    const rows = await base()
      .orderBy(order)
      .offset((page - 1) * size)
      .limit(size)
      .select('p.*', 'b.name as board_name')

    return ok('获取成功', { list: rows.map(postView), total, page, size, pages: Math.ceil(total / size) })
  })

  /* 帖子详情（同时 +1 浏览量，顺带返回当前用户是否点过赞） */
  route(app, '/api/forum_post_details', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '帖子ID']])
    if (err) return err

    const row = await db('forum_posts as p')
      .leftJoin('forum_boards as b', 'b.id', 'p.board_id')
      .where('p.app_id', s.app.id)
      .where('p.id', S(p.id))
      .whereNot('p.status', 'deleted')
      .select('p.*', 'b.name as board_name')
      .first()
    if (!row) return fail('帖子不存在或已删除')

    await db('forum_posts').where({ id: row.id }).increment('views', 1)

    const replies = await db('forum_replies')
      .where({ post_id: row.id, status: 'normal' })
      .orderBy('created_at', 'asc')

    // 当前身份（可能未登录，用于判断有没有点过赞）
    let liked = false
    const who = await speaker(p).catch(() => null)
    if (who?.ok) {
      const hit = await db('forum_likes')
        .where({ target_type: 'post', target_id: row.id, user_key: likeKey(who) })
        .first()
      liked = !!hit
    }

    return ok('获取成功', {
      post: { ...postView(row), content: row.content, board_name: row.board_name, liked: strBool(liked) },
      replies: replies.map(replyView),
    })
  })

  /* 发帖 */
  route(app, '/api/forum_post_create', async (p) => {
    const who = await speaker(p)
    if (!who.ok) return who.res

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

    const board = await db('forum_boards').where({ id: S(p.board_id), app_id: who.app.id }).first()
    if (!board) return fail('板块不存在')
    if (board.status === 'locked') return fail('该板块已锁定，暂不可发帖')

    // 发帖权限：all 所有人 / vip 仅会员 / admin 仅站长
    const need = board.post_min_role || 'all'
    if (need === 'admin' && who.role !== 'admin') return fail('该板块仅站长可发帖')
    if (need === 'vip') {
      const isVip = who.role === 'admin' || String(who.user?.vip) === 'true'
      if (!isVip) return fail('该板块仅会员可发帖')
    }

    const id = uuid()
    const now = nowStr()
    await db('forum_posts').insert({
      id,
      app_id: who.app.id,
      board_id: board.id,
      user_id: who.userId,
      author_name: who.name,
      author_role: who.role,
      title: S(p.title),
      content: S(p.content),
      pinned: 0,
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

  /* 回复帖子（支持 parent_id 二级回复） */
  route(app, '/api/forum_reply_create', async (p) => {
    const who = await speaker(p)
    if (!who.ok) return who.res

    const err = firstError(
      requireFields(p, [
        ['post_id', '帖子ID'],
        ['content', '回复内容'],
      ]),
      maxLen(p.content, 5000, '回复内容'),
    )
    if (err) return err

    const post = await db('forum_posts')
      .where({ id: S(p.post_id), app_id: who.app.id, status: 'normal' })
      .first()
    if (!post) return fail('帖子不存在或已删除')
    if (Number(post.locked)) return fail('该帖子已锁定，无法回复')

    const parentId = S(p.parent_id) || null
    if (parentId) {
      const parent = await db('forum_replies').where({ id: parentId, post_id: post.id }).first()
      if (!parent) return fail('要回复的楼层不存在')
    }

    const now = nowStr()
    const id = uuid()
    await db('forum_replies').insert({
      id,
      app_id: who.app.id,
      post_id: post.id,
      parent_id: parentId,
      user_id: who.userId,
      author_name: who.name,
      author_role: who.role,
      content: S(p.content),
      status: 'normal',
      created_at: now,
    })
    await db('forum_posts')
      .where({ id: post.id })
      .update({ replies: Number(post.replies || 0) + 1, last_reply_at: now })

    return ok('回复成功', { id })
  })

  /* 点赞 / 取消点赞（toggle） */
  route(app, '/api/forum_like', async (p) => {
    const who = await speaker(p)
    if (!who.ok) return who.res

    const err = requireFields(p, [['id', '目标ID']])
    if (err) return err

    const type = S(p.type) === 'reply' ? 'reply' : 'post'
    const targetId = S(p.id)

    // 目标必须存在且属于本应用
    const table = type === 'post' ? 'forum_posts' : 'forum_replies'
    const target = await db(table).where({ id: targetId, app_id: who.app.id }).first()
    if (!target) return fail('内容不存在')

    const key = likeKey(who)
    const hit = await db('forum_likes').where({ target_type: type, target_id: targetId, user_key: key }).first()

    if (hit) {
      await db('forum_likes').where({ id: hit.id }).del()
      await db(table).where({ id: targetId }).decrement('likes', 1)
      const now = await db(table).where({ id: targetId }).first()
      return ok('已取消点赞', { liked: strBool(false), likes: Math.max(0, Number(now?.likes) || 0) })
    }

    await db('forum_likes').insert({
      id: uuid(),
      app_id: who.app.id,
      target_type: type,
      target_id: targetId,
      user_key: key,
      created_at: nowStr(),
    })
    await db(table).where({ id: targetId }).increment('likes', 1)
    const now = await db(table).where({ id: targetId }).first()
    return ok('点赞成功', { liked: strBool(true), likes: Number(now?.likes) || 0 })
  })

  /* 我的帖子 / 我的回复 */
  route(app, '/api/forum_my_posts', async (p) => {
    const who = await speaker(p)
    if (!who.ok) return who.res

    const page = clampPage(p.page)
    const size = clampSize(p.limit || p.size)

    const q = db('forum_posts as p')
      .leftJoin('forum_boards as b', 'b.id', 'p.board_id')
      .where('p.app_id', who.app.id)
      .where('p.status', 'normal')

    if (who.role === 'admin') q.where('p.author_role', 'admin')
    else q.where('p.user_id', who.userId)

    const totalRow = await q.clone().clearSelect().clearOrder().count({ n: 'p.id' }).first()
    const rows = await q
      .clone()
      .orderBy('p.created_at', 'desc')
      .offset((page - 1) * size)
      .limit(size)
      .select('p.*', 'b.name as board_name')

    return ok('获取成功', { list: rows.map(postView), total: Number(totalRow?.n) || 0, page, size })
  })

  /* 删除自己的帖子 */
  route(app, '/api/forum_post_delete', async (p) => {
    const who = await speaker(p)
    if (!who.ok) return who.res
    const err = requireFields(p, [['id', '帖子ID']])
    if (err) return err

    const q = db('forum_posts').where({ id: S(p.id), app_id: who.app.id })
    if (who.role !== 'admin') q.where({ user_id: who.userId })
    const post = await q.first()
    if (!post) return fail('帖子不存在或无权删除')

    // 软删除：保留数据便于站长恢复
    await db('forum_posts').where({ id: post.id }).update({ status: 'deleted' })
    return ok('已删除')
  })

  /* 删除自己的回复 */
  route(app, '/api/forum_reply_delete', async (p) => {
    const who = await speaker(p)
    if (!who.ok) return who.res
    const err = requireFields(p, [['id', '回复ID']])
    if (err) return err

    const q = db('forum_replies').where({ id: S(p.id), app_id: who.app.id })
    if (who.role !== 'admin') q.where({ user_id: who.userId })
    const row = await q.first()
    if (!row) return fail('回复不存在或无权删除')

    await db('forum_replies').where({ id: row.id }).update({ status: 'deleted' })
    await db('forum_posts').where({ id: row.post_id }).decrement('replies', 1)
    return ok('已删除')
  })
}
