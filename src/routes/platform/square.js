import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireBoss } from '../admin/guard.js'
import { currentPlatform, requirePlatform, clientIp, log } from './guard.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * 站长社区（跨应用）
 *
 * 一片全平台共用的广场：所有站长都能看到彼此发的帖。
 * 身份有两种：
 *   boss     —— 站长（站长后台令牌，或 backstage+password）
 *   platform —— 平台管理员（平台令牌），发言带「平台」标签
 *
 * 两套后台共用这一组接口，靠 resolveSpeaker 判断身份即可；
 * 这样网页端只需要一份页面组件。
 */

const PAGE_MAX = 50
const clampPage = (v) => Math.max(1, Number(v) || 1)
const clampSize = (v) => Math.min(PAGE_MAX, Math.max(1, Number(v) || 20))

const boardView = (b, extra = {}) => ({
  id: b.id,
  name: b.name,
  intro: b.intro || '',
  icon: b.icon || '',
  sort: Number(b.sort) || 0,
  status: b.status || 'open',
  ...extra,
})

const postView = (r) => ({
  id: r.id,
  board_id: r.board_id,
  board: r.board_name || '',
  title: r.title,
  author: r.author_name,
  qq: r.author_qq || '',
  role: r.author_role,
  pinned: strBool(r.pinned),
  spotlight: strBool(r.spotlight),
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
  qq: r.author_qq || '',
  role: r.author_role,
  content: r.content,
  time: unix(r.created_at),
})

/**
 * 作者头像用 QQ 号：绑定过 QQ 的站长返回 qq，前端换成 qlogo 头像；
 * 没绑就返回空串，前端退化成用户名首字符。
 * 平台管理员条目也在 admin 表里（is_platform=1 的站长账号），一次批量查完即可。
 */
async function attachQq(list, key = 'author_id') {
  const ids = [...new Set(list.map((r) => r[key]).filter(Boolean))]
  if (!ids.length) return list
  const rows = await db('admin').whereIn('id', ids).select('id', 'qq')
  const map = Object.fromEntries(rows.map((r) => [r.id, r.qq || '']))
  for (const r of list) r.author_qq = map[r[key]] || ''
  return list
}

/** 判断当前发言者：平台令牌 > 站长令牌 / 站长凭据 */
async function speaker(request, p) {
  const pf = await currentPlatform(request)
  if (pf) return { ok: true, role: 'platform', id: pf.id, name: pf.nickname || pf.username }

  const a = await requireBoss(request, p)
  if (a.ok) return { ok: true, role: 'boss', id: a.boss.id, name: a.boss.username }
  return { ok: false, res: fail('请先登录后再发言') }
}

const isStaff = (who) => who.role === 'platform'

/**
 * 同一套实现同时挂在两个前缀下：
 *   /platform/api/square_*  —— 平台后台（平台令牌）
 *   /admin/api/square_*     —— 站长后台（站长令牌 / backstage+password）
 * 鉴权由 speaker() 自己判断，所以不需要写两遍。
 */
function registerAt(app, prefix) {
  const at = (name) => `${prefix}/square_${name}`

  /* ---------------- 板块 ---------------- */

  route(app, at('boards'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res
    const boards = await db('boss_boards').orderBy('sort', 'asc').orderBy('created_at', 'asc')
    const counts = await db('boss_posts').whereNot('status', 'deleted').groupBy('board_id').select('board_id').count({ n: '*' })
    const map = Object.fromEntries(counts.map((c) => [c.board_id, Number(c.n) || 0]))
    return ok('获取成功', { list: boards.map((b) => boardView(b, { posts: map[b.id] || 0 })) })
  })

  /* ---------------- 帖子 ---------------- */

  route(app, at('posts'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res

    const pg = clampPage(p.page)
    const ps = clampSize(p.size)
    const boardId = S(p.board_id)
    const kw = S(p.keyword)
    const sort = S(p.sort) === 'hot' ? 'hot' : S(p.sort) === 'new' ? 'new' : 'active'

    const base = () => {
      const q = db('boss_posts as t')
        .leftJoin('boss_boards as b', 'b.id', 't.board_id')
        .whereNot('t.status', 'deleted')
        .select('t.*', 'b.name as board_name')
      if (boardId) q.where('t.board_id', boardId)
      if (kw) q.where((x) => x.where('t.title', 'like', `%${kw}%`).orWhere('t.content', 'like', `%${kw}%`).orWhere('t.author_name', 'like', `%${kw}%`))
      return q
    }

    const total = await base().count({ n: 't.id' }).first()
    const q = base()
    if (sort === 'hot') q.orderBy('t.pinned', 'desc').orderBy('t.likes', 'desc').orderBy('t.replies', 'desc')
    else if (sort === 'new') q.orderBy('t.pinned', 'desc').orderBy('t.created_at', 'desc')
    else q.orderBy('t.pinned', 'desc').orderByRaw('COALESCE(t.last_reply_at, t.created_at) DESC')

    const rows = await q.limit(ps).offset((pg - 1) * ps)
    await attachQq(rows)
    return ok('获取成功', { total: Number(total?.n) || 0, page: pg, size: ps, list: rows.map(postView) })
  })

  route(app, at('post'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res
    const id = S(p.id)
    if (!id) return fail('缺少帖子 id')

    const row = await db('boss_posts as t')
      .leftJoin('boss_boards as b', 'b.id', 't.board_id')
      .where('t.id', id)
      .whereNot('t.status', 'deleted')
      .select('t.*', 'b.name as board_name')
      .first()
    if (!row) return fail('帖子不存在或已被删除')

    await db('boss_posts').where({ id }).increment('views', 1)

    const replies = await db('boss_replies').where({ post_id: id }).whereNot('status', 'deleted').orderBy('created_at', 'asc')
    await attachQq([row])
    await attachQq(replies)
    const liked = await db('boss_likes')
      .where({ target_type: 'post', target_id: id, user_key: `${who.role}:${who.id}` })
      .first('id')
    const myLikes = await db('boss_likes')
      .where({ target_type: 'reply', user_key: `${who.role}:${who.id}` })
      .whereIn('target_id', replies.map((r) => r.id).concat(''))
      .select('target_id')

    return ok('获取成功', {
      post: { ...postView(row), content: row.content, mine: row.author_id === who.id && row.author_role === who.role },
      replies: replies.map((r) => ({ ...replyView(r), liked: myLikes.some((x) => x.target_id === r.id), mine: r.author_id === who.id && r.author_role === who.role })),
      liked: !!liked,
      me: { role: who.role, name: who.name, staff: isStaff(who) },
    })
  })

  route(app, at('create'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res
    const err = firstError(
      requireFields(p, [
        ['title', '标题'],
        ['content', '正文'],
      ]),
      maxLen(p.title, 160, '标题'),
      maxLen(p.content, 20000, '正文'),
    )
    if (err) return err

    let boardId = S(p.board_id)
    if (boardId) {
      const b = await db('boss_boards').where({ id: boardId }).first()
      if (!b) return fail('板块不存在')
      if (b.status === 'locked' && !isStaff(who)) return fail('该板块已锁定，暂停发帖')
    } else {
      const first = await db('boss_boards').orderBy('sort', 'asc').first()
      if (!first) return fail('社区还没有板块')
      boardId = first.id
    }

    const id = uuid()
    await db('boss_posts').insert({
      id,
      board_id: boardId,
      author_id: who.id,
      author_name: who.name,
      author_role: who.role,
      title: S(p.title),
      content: S(p.content),
      pinned: 0,
      spotlight: 0,
      locked: 0,
      status: 'normal',
      views: 0,
      likes: 0,
      replies: 0,
      last_reply_at: null,
      created_at: nowStr(),
    })
    return ok('发布成功', { id })
  })

  route(app, at('reply'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res
    const postId = S(p.post_id)
    const content = S(p.content)
    if (!postId || !content) return fail('回复内容不能为空')
    if (content.length > 5000) return fail('回复内容过长')

    const post = await db('boss_posts').where({ id: postId }).whereNot('status', 'deleted').first()
    if (!post) return fail('帖子不存在')
    if (Number(post.locked) && !isStaff(who)) return fail('该帖子已锁定，无法回复')

    const parentId = S(p.parent_id) || null
    if (parentId) {
      const parent = await db('boss_replies').where({ id: parentId, post_id: postId }).first('id')
      if (!parent) return fail('被回复的内容不存在')
    }

    const id = uuid()
    const ts = nowStr()
    await db('boss_replies').insert({
      id,
      post_id: postId,
      parent_id: parentId,
      author_id: who.id,
      author_name: who.name,
      author_role: who.role,
      content,
      status: 'normal',
      created_at: ts,
    })
    await db('boss_posts').where({ id: postId }).increment('replies', 1).update({ last_reply_at: ts })
    return ok('回复成功', { id })
  })

  route(app, at('like'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res
    const type = S(p.type) === 'reply' ? 'reply' : 'post'
    const targetId = S(p.id)
    if (!targetId) return fail('缺少目标 id')

    const table = type === 'post' ? 'boss_posts' : 'boss_replies'
    const target = await db(table).where({ id: targetId }).first()
    if (!target) return fail('内容不存在')

    const key = `${who.role}:${who.id}`
    const existed = await db('boss_likes').where({ target_type: type, target_id: targetId, user_key: key }).first('id')
    if (existed) {
      await db('boss_likes').where({ id: existed.id }).del()
      if (type === 'post') await db('boss_posts').where({ id: targetId }).decrement('likes', 1)
      const row = await db(table).where({ id: targetId }).first()
      return ok('已取消点赞', { liked: 'false', likes: Math.max(0, Number(row.likes) || 0) })
    }

    await db('boss_likes').insert({ id: uuid(), target_type: type, target_id: targetId, user_key: key, created_at: nowStr() })
    if (type === 'post') await db('boss_posts').where({ id: targetId }).increment('likes', 1)
    const row = await db(table).where({ id: targetId }).first()
    return ok('已点赞', { liked: 'true', likes: Number(row.likes) || 0 })
  })

  /* 我发的帖 */
  route(app, at('mine'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res
    const rows = await db('boss_posts as t')
      .leftJoin('boss_boards as b', 'b.id', 't.board_id')
      .where({ 't.author_id': who.id })
      .whereNot('t.status', 'deleted')
      .orderBy('t.created_at', 'desc')
      .select('t.*', 'b.name as board_name')
      .limit(100)
    await attachQq(rows)
    return ok('获取成功', { list: rows.map(postView) })
  })

  /* 删除自己的帖子（平台人员可删任何） */
  route(app, at('delete'), async (p, request) => {
    const who = await speaker(request, p)
    if (!who.ok) return who.res
    const id = S(p.id)
    const post = await db('boss_posts').where({ id }).first()
    if (!post) return fail('帖子不存在')
    const mine = post.author_id === who.id && post.author_role === who.role
    if (!mine && !isStaff(who)) return fail('只能删除自己发布的帖子')

    await db('boss_posts').where({ id }).update({ status: 'deleted' })
    return ok('已删除')
  })

  /* ---------------- 平台侧管理动作（置顶 / 精华 / 锁定 / 隐藏） ---------------- */

  route(app, at('flag'), async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    const post = await db('boss_posts').where({ id }).first()
    if (!post) return fail('帖子不存在')

    const patch = {}
    for (const k of ['pinned', 'spotlight', 'locked']) {
      if (p[k] !== undefined && p[k] !== '') patch[k] = ['1', 'true', 'yes', 'on'].includes(String(p[k]).toLowerCase()) ? 1 : 0
    }
    if (S(p.status)) patch.status = S(p.status)
    if (!Object.keys(patch).length) return fail('没有要修改的字段')

    await db('boss_posts').where({ id }).update(patch)
    await log(a.admin, 'square.flag', { type: 'post', id, name: post.title, detail: JSON.stringify(patch), ip: clientIp(request) })
    return ok('已更新')
  })

  /* 板块管理（平台） */
  route(app, at('board_save'), async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    const name = S(p.name)
    if (!id) {
      if (!name) return fail('板块名称不能为空')
      const nid = uuid()
      await db('boss_boards').insert({
        id: nid,
        name: name.slice(0, 64),
        intro: S(p.intro).slice(0, 255),
        icon: S(p.icon).slice(0, 16),
        sort: Number(p.sort) || 100,
        status: S(p.status) === 'locked' ? 'locked' : 'open',
        created_at: nowStr(),
      })
      await log(a.admin, 'square.board.create', { type: 'board', id: nid, name, ip: clientIp(request) })
      return ok('板块已创建', { id: nid })
    }

    const row = await db('boss_boards').where({ id }).first()
    if (!row) return fail('板块不存在')
    const patch = {}
    if (name) patch.name = name.slice(0, 64)
    if (p.intro !== undefined) patch.intro = S(p.intro).slice(0, 255)
    if (p.icon !== undefined) patch.icon = S(p.icon).slice(0, 16)
    if (p.sort !== undefined) patch.sort = Number(p.sort) || 100
    if (S(p.status)) patch.status = S(p.status) === 'locked' ? 'locked' : 'open'
    await db('boss_boards').where({ id }).update(patch)
    return ok('板块已更新')
  })

  route(app, at('board_delete'), async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    const row = await db('boss_boards').where({ id }).first()
    if (!row) return fail('板块不存在')
    const n = await db('boss_posts').where({ board_id: id }).whereNot('status', 'deleted').count({ n: '*' }).first()
    if (Number(n?.n) > 0) return fail('板块下还有帖子，先移走或删除帖子')
    await db('boss_boards').where({ id }).del()
    await log(a.admin, 'square.board.delete', { type: 'board', id, name: row.name, ip: clientIp(request) })
    return ok('板块已删除')
  })

  return app
}

export default function register(app) {
  registerAt(app, '/platform/api')
  // 站长后台复用同一组接口（站长只需要讨论区，不需要平台审核动作）
  registerAt(app, '/admin/api')
  return app
}
