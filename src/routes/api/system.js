import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { locateApp, SCOPE_FAIL } from '../../core/scope.js'
import { bearer, verifyToken } from '../../core/token.js'
import { route } from '../../core/route.js'
import { nowStr, today, monthStart, dayStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { sendMail, mailReady } from '../../core/mail.js'
import { requireFields, maxLen, oneOf, firstError, S } from '../../core/validate.js'

/**
 * §5.1 公告 / 更新 / 统计（7 个）
 */

/**
 * 版本号 → 可比较整数
 * "1.0.0" → 1000000，即 major*1e6 + minor*1e3 + patch
 * 这样 manifest 里的 versionCode=100（=1.0.0）与 edition="1.0.0" 能对上。
 * 写成纯数字（如 "101000"）时原样返回，方便手写发布说明。
 */
function versionToCode(v) {
  const raw = S(v).trim()
  if (/^\d+$/.test(raw)) return Number(raw)
  const m = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(raw)
  if (!m) return 0
  const [, a = 0, b = 0, c = 0] = m
  return Number(a) * 1000000 + Number(b) * 1000 + Number(c)
}

/**
 * 检测更新用的应用定位
 *
 * 与 locateApp 的区别：客户端（App / 小程序）只带 appid，不应该带着站长密码。
 * 允许两条路：
 *   1) apikey = 应用的 secret（客户端正规接入方式）
 *   2) Authorization: Bearer <站长令牌>（移动端管理台自己检测更新时走这条）
 * 两者都没带时按 appid 放行——更新信息本身不是敏感数据，
 * 与原版 /api/update_obtain 的宽松度保持一致，避免老客户端升级不上。
 */
async function locateAppForUpdate(p, request) {
  const appid = S(p.appid)
  if (!appid) return { ok: false, res: SCOPE_FAIL() }
  const app = await db('api_apps').where({ appid }).first()
  if (!app) return { ok: false, res: SCOPE_FAIL() }

  // 1) 客户端密钥
  const key = S(p.apikey) || S(p.key)
  if (key) {
    if (key !== String(app.secret)) return { ok: false, res: fail('API密匙错误') }
    return { ok: true, app }
  }

  // 2) 站长令牌（可选校验：带了就必须是这个应用的主人）
  const token = bearer(request)
  if (token) {
    const body = verifyToken(token)
    if (body && String(body.id) === String(app.admin_id)) return { ok: true, app }
  }

  return { ok: true, app }
}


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

  /* 检测更新（客户端带自己的版本号来比对） */
  route(app, '/api/app_check_update', async (p, request) => {
    const s = await locateAppForUpdate(p, request)
    if (!s.ok) return s.res

    const row = await db('releases').where({ app_id: s.app.id, is_latest: 1 }).orderBy('created_at', 'desc').first()
    if (!row) {
      return ok('已是最新版本', {
        has_update: 'false',
        latest: '',
        latest_code: 0,
        current: S(p.version) || '',
        current_code: Number(p.version_code || p.versionCode) || 0,
        force: 'false',
        min_code: 0,
        link: '',
        content: '',
        published: 0,
      })
    }

    /* 客户端版本号：优先用数字 version_code，退化到解析 "1.2.3" 字符串 */
    const curCode = Number(p.version_code || p.versionCode) || versionToCode(p.version)
    const latestCode = versionToCode(row.edition)

    /* 最低可运行版本：写在更新说明里的 [min:1.1.0]（也接受 [min:101000] 这种数字），没写则不强制 */
    const minMatch = /\[min:\s*([\d.]+)\]/i.exec(String(row.content || ''))
    const minCode = minMatch ? versionToCode(minMatch[1]) : 0

    const hasUpdate = latestCode > curCode
    /* 平台过滤：更新说明里写了 [platform:android] 之类，只在对应平台下发 */
    const platMatch = /\[platform:\s*([a-z,]+)\]/i.exec(String(row.content || ''))
    const platforms = platMatch ? platMatch[1].toLowerCase().split(',').map((x) => x.trim()) : []
    const platform = S(p.platform).toLowerCase()
    if (platforms.length && platform && !platforms.includes(platform)) {
      return ok('该平台暂无更新', {
        has_update: 'false',
        latest: row.edition,
        latest_code: latestCode,
        current: S(p.version) || '',
        current_code: curCode,
        force: 'false',
        min_code: minCode,
        link: '',
        content: '',
        published: unix(row.created_at),
      })
    }

    return ok(hasUpdate ? '发现新版本' : '已是最新版本', {
      has_update: hasUpdate ? 'true' : 'false',
      latest: row.edition,
      latest_code: latestCode,
      current: S(p.version) || '',
      current_code: curCode,
      force: minCode > 0 && curCode < minCode ? 'true' : 'false',
      min_code: minCode,
      link: row.link || '',
      content: row.content || '',
      published: unix(row.created_at),
    })
  })

  /**
   * 移动端更新检测（精简版）
   *
   * 只要四个字段，站长在网页端「内容发布 → 版本更新」里维护：
   *   version  版本号（如 1.8.0）
   *   content  更新内容
   *   link     更新链接（apk / 应用商店）
   *   force    是否强制更新（true / false）
   *
   * 不要求令牌，带 appid 即可；同一个 appid 取最新一条版本记录。
   */
  route(app, '/api/app_update', async (p, request) => {
    const s = await locateAppForUpdate(p, request)
    if (!s.ok) return s.res

    const row = await db('releases')
      .where({ app_id: s.app.id, is_latest: 1 })
      .orderBy('created_at', 'desc')
      .first()

    return ok('获取成功', {
      version: row ? row.edition : '',
      content: row ? row.content || '' : '',
      link: row ? row.link : '',
      force: !!(row && Number(row.force)),
    })
  }, ['GET', 'POST'])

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
