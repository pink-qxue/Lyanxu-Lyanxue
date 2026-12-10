import fs from 'node:fs'
import path from 'node:path'
import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, today, monthStart, unix, dayStr } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireApp, requireBoss } from './guard.js'
import { sendMail, mailReady } from '../../core/mail.js'
import { requireFields, oneOf, firstError, S } from '../../core/validate.js'
import { ROOT } from '../../config.js'

/**
 * §6.2 公告 / 版本 / 源码审核 / 统计 / 邮件
 */

const UPLOAD_DIR = path.join(ROOT, 'uploads')

export default function register(app) {
  /* ---------------- 公告 ---------------- */
  route(app, '/admin/api/notice_release', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['content', '公告内容']])
    if (err) return err

    const id = uuid()
    await db('notices').insert({ id, app_id: s.app.id, content: S(p.content), created_at: nowStr() })
    return ok('发布成功', { id })
  })

  route(app, '/admin/api/notice_list', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const rows = await db('notices').where({ app_id: s.app.id }).orderBy('created_at', 'desc').limit(50)
    return ok('获取成功', {
      list: rows.map((r) => ({ id: r.id, content: r.content, time: unix(r.created_at) })),
    })
  })

  route(app, '/admin/api/notice_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '公告ID']])
    if (err) return err
    const n = await db('notices').where({ id: S(p.id), app_id: s.app.id }).del()
    return n ? ok('删除成功') : fail('公告不存在')
  })

  /* ---------------- 版本 ---------------- */
  route(app, '/admin/api/update_release', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [
      ['edition', '版本号'],
      ['link', '下载链接'],
    ])
    if (err) return err

    const id = uuid()
    await db.transaction(async (trx) => {
      await trx('releases').where({ app_id: s.app.id }).update({ is_latest: 0 })
      await trx('releases').insert({
        id,
        app_id: s.app.id,
        edition: S(p.edition).slice(0, 32),
        link: S(p.link).slice(0, 512),
        content: S(p.content),
        is_latest: 1,
        force: S(p.force) === '1' || S(p.force) === 'true' ? 1 : 0,
        created_at: nowStr(),
      })
    })
    return ok('发布成功', { id })
  })

  /* 修改某条版本（版本号 / 更新内容 / 更新链接 / 是否强制），移动端更新检测读的就是这一条 */
  route(app, '/admin/api/update_edit', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '版本ID']])
    if (err) return err

    const row = await db('releases').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!row) return fail('版本不存在')

    const patch = {}
    if (S(p.edition)) patch.edition = S(p.edition).slice(0, 32)
    if (S(p.link)) patch.link = S(p.link).slice(0, 512)
    if (p.content !== undefined) patch.content = S(p.content)
    if (p.force !== undefined) patch.force = S(p.force) === '1' || S(p.force) === 'true' ? 1 : 0
    if (!Object.keys(patch).length) return fail('没有要修改的内容')

    await db('releases').where({ id: row.id }).update(patch)
    return ok('已保存')
  })

  route(app, '/admin/api/release_list', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const rows = await db('releases').where({ app_id: s.app.id }).orderBy('created_at', 'desc').limit(50)
    return ok('获取成功', {
      list: rows.map((r) => ({
        id: r.id,
        edition: r.edition,
        link: r.link,
        content: r.content || '',
        latest: !!Number(r.is_latest),
        force: !!Number(r.force),
        time: unix(r.created_at),
      })),
    })
  })

  /* ---------------- 源码上传 / 审核 ---------------- */
  route(app, '/admin/api/source_upload', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res

    let title = S(p.title)
    let link = S(p.link)
    let versionTag = S(p.version_tag || p.version) || 'V3'
    let content = S(p.content)

    // 支持 multipart 文件上传
    if (request.isMultipart && request.isMultipart()) {
      const data = await request.file()
      if (data) {
        title = title || S(data.fields?.title?.value) || data.filename
        versionTag = S(data.fields?.version_tag?.value) || versionTag
        content = content || S(data.fields?.content?.value)
        fs.mkdirSync(UPLOAD_DIR, { recursive: true })
        const safeName = `${Date.now()}-${Buffer.from(data.filename || 'file').toString('hex').slice(0, 16)}${path.extname(data.filename || '')}`
        const target = path.join(UPLOAD_DIR, safeName)
        await new Promise((resolve, reject) => {
          const ws = fs.createWriteStream(target)
          data.file.pipe(ws)
          ws.on('finish', resolve)
          ws.on('error', reject)
        })
        link = `/uploads/${safeName}`
      }
    }

    if (!title) return fail('源码标题不能为空')
    if (!link) return fail('源码文件或下载链接不能为空')

    const id = uuid()
    await db('sources').insert({
      id,
      app_id: null,
      admin_id: auth.boss.id,
      title: title.slice(0, 160),
      image: S(p.image).slice(0, 512),
      link,
      version_tag: versionTag.slice(0, 32),
      content,
      status: 'pending',
      review_note: '',
      created_at: nowStr(),
    })
    return ok('上传成功，等待审核', { id })
  })

  route(app, '/admin/api/source_list', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const q = db('sources')
    if (S(p.scope) !== 'all') q.where({ admin_id: auth.boss.id })
    if (S(p.status)) q.where({ status: S(p.status) })
    const rows = await q.orderBy('created_at', 'desc').limit(100)

    const admins = await db('admin').select('id', 'username')
    const nameOf = Object.fromEntries(admins.map((a) => [a.id, a.username]))
    return ok('获取成功', {
      list: rows.map((r) => ({
        id: r.id,
        title: r.title,
        image: r.image,
        link: r.link,
        version: r.version_tag,
        content: r.content || '',
        status: r.status,
        note: r.review_note || '',
        author: nameOf[r.admin_id] || '-',
        time: unix(r.created_at),
      })),
    })
  })

  route(app, '/admin/api/source_adopt', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const err = requireFields(p, [['id', '源码ID']])
    if (err) return err
    const n = await db('sources').where({ id: S(p.id) }).update({ status: 'approved', review_note: S(p.note) })
    return n ? ok('已通过') : fail('源码不存在')
  })

  route(app, '/admin/api/source_no', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const err = requireFields(p, [['id', '源码ID']])
    if (err) return err
    const n = await db('sources')
      .where({ id: S(p.id) })
      .update({ status: 'rejected', review_note: S(p.note || p.reason) })
    return n ? ok('已驳回') : fail('源码不存在')
  })

  /* ---------------- 统计 ---------------- */
  route(app, '/admin/api/statistics_obtain', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const appId = s.app.id
    const t = today()
    const m = monthStart()

    const cnt = async (kind, mode) => {
      const q = db('stats').where({ app_id: appId, kind })
      if (mode === 'day') q.where('occurred_on', '=', t)
      if (mode === 'month') q.where('occurred_on', '>=', m)
      const row = await q.count({ n: '*' }).first()
      return Number(row?.n || 0)
    }

    const users = await db('app_users').where({ app_id: appId }).count({ n: '*' }).first()
    const pending = await db('feedbacks').where({ app_id: appId, status: 'pending' }).count({ n: '*' }).first()
    const orders = await db('shop_orders').where({ app_id: appId }).count({ n: '*' }).first()

    return ok('获取成功', {
      user: Number(users?.n || 0),
      up: await cnt('launch'),
      monthstart: await cnt('launch', 'month'),
      daystart: await cnt('launch', 'day'),
      monthlyregistration: await cnt('register', 'month'),
      dayregister: await cnt('register', 'day'),
      sign: await cnt('sign', 'day'),
      feedback_pending: Number(pending?.n || 0),
      orders: Number(orders?.n || 0),
    })
  })

  route(app, '/admin/api/statistics_details', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const type = S(p.type) || 'daystart'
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

    return ok('获取成功', {
      list: rows
        .map((r) => ({ time: dayStr(r.occurred_on) || String(r.occurred_on).slice(0, 10), data: Number(r.n) }))
        .sort((a, b) => (a.time < b.time ? -1 : 1)),
    })
  })

  /* ---------------- 邮件 ---------------- */
  route(app, '/admin/api/email_send', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = firstError(
      requireFields(p, [
        ['email', '收件邮箱'],
        ['title', '标题'],
        ['content', '内容'],
      ]),
    )
    if (err) return err
    if (!mailReady(s.app)) return fail('请先在「我的应用 → 邮件」里配置发信邮箱与授权码')

    const r = await sendMail(s.app, {
      to: S(p.email),
      subject: S(p.title),
      text: S(p.content),
      html: `<div style="font-family:system-ui,sans-serif;white-space:pre-wrap">${S(p.content)}</div>`,
    })
    if (!r.sent && !r.dev) return fail(`发送失败：${r.error}`)
    return ok('发送成功')
  })
}
