import bcrypt from 'bcryptjs'
import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { route } from '../../core/route.js'
import { signToken } from '../../core/token.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireBoss, appOf } from './guard.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'
import {
  passportEnabled,
  passportBase,
  passportLogin,
  passportVerify,
  normalizeUid,
  toLocalUsername,
} from '../../core/passport.js'

const BCRYPT_ROUNDS = 10

const bossView = (b) => ({
  id: b.id,
  username: b.username,
  email: b.email || '',
  qq: b.qq || '',
  vip: strBool(!!b.vip_expires_at && new Date(String(b.vip_expires_at).replace(' ', 'T')).getTime() > Date.now()),
  viptime: b.vip_expires_at ? unix(b.vip_expires_at) : 0,
  created: unix(b.created_at),
  /* 澜枢通行证绑定状态（只回布尔，uid 不向前端暴露） */
  passport: strBool(!!b.passport_uid),
  /* 是否平台管理员（可进平台后台、管站长社区） */
  is_platform: strBool(!!b.is_platform),
})

/* ------------------------------------------------------------------ *
 * 澜枢通行证（只用于站长身份；终端用户与平台管理员仍走本地账号）
 * ------------------------------------------------------------------ */

/** 本地账号名被占用时给个可读后缀：lyan → lyan_p9e05 */
async function freeUsername(want, uid) {
  const base = toLocalUsername(want) || 'lx_user'
  const taken = async (name) => !!(await db('admin').where({ username: name }).first('id'))
  if (!(await taken(base))) return base

  const tail = uid.replace(/^U/, '').toLowerCase().slice(-4)
  const first = `${base.slice(0, 48)}_p${tail}`
  if (!(await taken(first))) return first

  for (let i = 2; i <= 99; i++) {
    const name = `${base.slice(0, 46)}_p${tail}${i}`
    if (!(await taken(name))) return name
  }
  return `${base.slice(0, 40)}_p${uid.toLowerCase()}_${Date.now().toString(36).slice(-4)}`
}

/** 首次用通行证登录：按 uid 懒注册一条本地站长档案 */
async function createPassportBoss(user, uid) {
  const id = uuid()
  const username = await freeUsername(user.username, uid)
  await db('admin').insert({
    id,
    username,
    // 通行证账号不在本站存密码，落一个随机散列，避免空密码/撞库命中
    password_hash: await bcrypt.hash(`passport:${uid}:${uuid()}`, BCRYPT_ROUNDS),
    passport_uid: uid,
    email: '',
    qq: '',
    vip_expires_at: null,
    status: 'active',
    created_at: nowStr(),
    updated_at: nowStr(),
  })
  return db('admin').where({ id }).first()
}

/** 通行证身份 → 本站站长会话 */
async function enterByPassport(user, created) {
  const uid = normalizeUid(user.uid)
  if (!uid) return fail('通行证账号信息不完整，请重新登录')

  let boss = await db('admin').where({ passport_uid: uid }).first()
  if (!boss) boss = await createPassportBoss(user, uid)
  if (!boss) return fail('创建本地站长档案失败，请稍后重试')
  if (boss.status !== 'active') return fail('该站长账号已被禁用')

  const apps = await db('api_apps').where({ admin_id: boss.id }).orderBy('created_at', 'asc')
  const isPlatform = !!Number(boss.is_platform)
  return ok(created ? '通行证首次登录，已自动创建站长档案' : '登录成功', {
    token: signToken({ id: boss.id, username: boss.username, scope: 'boss' }),
    admin: bossView(boss),
    apps: apps.map(appOf),
    can_platform: strBool(isPlatform),
    platform_token: isPlatform
      ? signToken({ id: boss.id, username: boss.username, scope: 'platform', src: 'admin' }, 24)
      : '',
  })
}

export default function register(app) {
  /* 登录页用它决定要不要显示「澜枢通行证」入口（公开） */
  route(app, '/admin/api/passport_config', async () =>
    ok('获取成功', {
      enabled: strBool(passportEnabled()),
      base: passportEnabled() ? passportBase() : '',
      brand: '澜枢通行证',
    }),
  )

  /* 通行证账号密码登录：后端代理，前端不碰通行证令牌，也不依赖跨域 */
  route(app, '/admin/api/passport_login', async (p) => {
    if (!passportEnabled()) return fail('本站未开启澜枢通行证登录')

    const err = requireFields(p, [
      ['username', '通行证账号'],
      ['password', '通行证密码'],
    ])
    if (err) return err

    let session
    try {
      session = await passportLogin(S(p.username), S(p.password))
    } catch (e) {
      return fail(e.message || '通行证登录失败')
    }

    const existed = await db('admin').where({ passport_uid: session.user.uid }).first('id')
    return enterByPassport(session.user, !existed)
  })

  /* 已有通行证令牌（前端 SDK / 跨域 SSO 拿到的）换本站会话 */
  route(app, '/admin/api/passport_token', async (p) => {
    if (!passportEnabled()) return fail('本站未开启澜枢通行证登录')

    const token = S(p.token) || S(p.passport_token)
    if (!token) return fail('缺少通行证令牌')

    let v
    try {
      v = await passportVerify(token)
    } catch (e) {
      return fail(e.message || '通行证校验失败')
    }
    if (!v.valid) return fail('通行证登录已失效，请重新登录')

    const existed = await db('admin').where({ passport_uid: v.user.uid }).first('id')
    return enterByPassport(v.user, !existed)
  })

  /* 已登录站长绑定通行证（存量站长迁移用）：token 或 账号密码 二选一 */
  route(app, '/admin/api/passport_bind', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    if (!passportEnabled()) return fail('本站未开启澜枢通行证登录')

    let uid = ''
    try {
      const token = S(p.token)
      if (token) {
        const v = await passportVerify(token)
        if (!v.valid) return fail('通行证登录已失效，请重新登录')
        uid = v.user.uid
      } else {
        const err = requireFields(p, [
          ['username', '通行证账号'],
          ['password', '通行证密码'],
        ])
        if (err) return err
        uid = (await passportLogin(S(p.username), S(p.password))).user.uid
      }
    } catch (e) {
      return fail(e.message || '通行证校验失败')
    }

    if (auth.boss.passport_uid === uid) return ok('已绑定该通行证账号', { admin: bossView(auth.boss) })
    if (auth.boss.passport_uid) return fail('当前站长账号已绑定其它通行证账号，请先解绑')

    /* 该通行证之前用「通行证登录」自动建过空档案？
     * 底下没有应用就把 uid 摘下来让本次绑定接上，否则两个空壳账号会互相卡死 */
    let merged = false
    const taken = await db('admin').where({ passport_uid: uid }).whereNot({ id: auth.boss.id }).first()
    if (taken) {
      const row = await db('api_apps').where({ admin_id: taken.id }).count({ n: 'id' }).first()
      if (Number(row?.n || 0) > 0) {
        return fail('该通行证账号已绑定到另一个站长账号（对方名下已有应用），请先在那边的设置页解绑')
      }
      await db('admin').where({ id: taken.id }).update({ passport_uid: null, updated_at: nowStr() })
      merged = true
    }

    await db('admin').where({ id: auth.boss.id }).update({ passport_uid: uid, updated_at: nowStr() })
    const boss = await db('admin').where({ id: auth.boss.id }).first()
    return ok(merged ? '绑定成功，已接管此前自动创建的空档案' : '绑定成功，下次可直接用澜枢通行证登录', {
      admin: bossView(boss),
    })
  })

  /* 解绑：必须验一次本站密码，否则会把自己锁在门外 */
  route(app, '/admin/api/passport_unbind', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    if (!auth.boss.passport_uid) return ok('当前账号未绑定通行证')

    const pass = S(p.password)
    if (!pass) return fail('解绑前请先输入本站账号密码，确认之后还能用密码登录')
    if (!(await bcrypt.compare(pass, auth.boss.password_hash))) return fail('本站账号密码不正确')

    await db('admin').where({ id: auth.boss.id }).update({ passport_uid: null, updated_at: nowStr() })
    const boss = await db('admin').where({ id: auth.boss.id }).first()
    return ok('已解绑，之后请用本站账号密码登录', { admin: bossView(boss) })
  })

  /* 本账号的通行证状态（联网状态由前端单独探活，不在这里拖慢设置页） */
  route(app, '/admin/api/passport_status', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    return ok('获取成功', {
      enabled: strBool(passportEnabled()),
      base: passportEnabled() ? passportBase() : '',
      bound: strBool(!!auth.boss.passport_uid),
    })
  })

  /* 站长登录 */
  route(app, '/admin/api/login', async (p) => {
    const err = requireFields(p, [
      ['username', '账号'],
      ['password', '密码'],
    ])
    if (err) return err

    const boss = await db('admin').where({ username: S(p.username) }).first()
    if (!boss) return fail('账号或密码不正确')
    if (boss.status !== 'active') return fail('账号已被禁用')
    const okPass = await bcrypt.compare(S(p.password), boss.password_hash)
    if (!okPass) return fail('账号或密码不正确')

    const apps = await db('api_apps').where({ admin_id: boss.id }).orderBy('created_at', 'asc')
    /* 平台管理员：同一次登录顺带签一张平台令牌，网页端据此直接进平台后台、管站长社区 */
    const isPlatform = !!Number(boss.is_platform)
    return ok('登录成功', {
      token: signToken({ id: boss.id, username: boss.username, scope: 'boss' }),
      admin: bossView(boss),
      apps: apps.map(appOf),
      can_platform: strBool(isPlatform),
      platform_token: isPlatform
        ? signToken({ id: boss.id, username: boss.username, scope: 'platform', src: 'admin' }, 24)
        : '',
    })
  })

  /* 站长注册 */
  route(app, '/admin/api/register', async (p) => {
    const err = firstError(
      requireFields(p, [
        ['username', '账号'],
        ['password', '密码'],
      ]),
      maxLen(p.username, 64, '账号'),
    )
    if (err) return err
    const username = S(p.username)
    const password = S(p.password)
    if (!/^[\w.@-]{3,64}$/.test(username)) return fail('账号只能包含字母、数字、下划线，3~64 位')
    if (password.length < 6) return fail('密码不能少于 6 位')

    const exists = await db('admin').where({ username }).first('id')
    if (exists) return fail('该账号已注册')

    const id = uuid()
    await db('admin').insert({
      id,
      username,
      password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      email: S(p.email),
      qq: S(p.qq),
      vip_expires_at: null,
      status: 'active',
      created_at: nowStr(),
      updated_at: nowStr(),
    })

    return ok('注册成功', { token: signToken({ id, username, scope: 'boss' }), admin: bossView(await db('admin').where({ id }).first()), apps: [] })
  })

  /* 当前站长 */
  route(app, '/admin/api/me', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const apps = await db('api_apps').where({ admin_id: auth.boss.id }).orderBy('created_at', 'asc')
    const isPlatform = !!Number(auth.boss.is_platform)
    return ok('获取成功', {
      admin: bossView(auth.boss),
      apps: apps.map(appOf),
      can_platform: strBool(isPlatform),
      /* 刷新页面时重新签发一张，避免平台令牌过期后无法管理站长社区 */
      platform_token: isPlatform
        ? signToken({ id: auth.boss.id, username: auth.boss.username, scope: 'platform', src: 'admin' }, 24)
        : '',
    })
  }, ['GET', 'POST'])

  /* 改密码 */
  route(app, '/admin/api/password', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res

    const oldPass = S(p.oldpass) || S(p.old_password)
    const newPass = S(p.newpass) || S(p.new_password) || S(p.password)
    if (!oldPass || !newPass) return fail('原密码和新密码都不能为空')
    if (newPass.length < 6) return fail('新密码不能少于 6 位')
    if (!(await bcrypt.compare(oldPass, auth.boss.password_hash))) return fail('原密码不正确')

    await db('admin')
      .where({ id: auth.boss.id })
      .update({ password_hash: await bcrypt.hash(newPass, BCRYPT_ROUNDS), updated_at: nowStr() })
    return ok('密码修改成功')
  })

  /* 改邮箱 */
  route(app, '/admin/api/email', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const email = S(p.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('邮箱格式不正确')

    await db('admin').where({ id: auth.boss.id }).update({ email, updated_at: nowStr() })
    return ok('邮箱修改成功')
  })

  /* 绑定 / 修改 QQ（传空字符串解绑） */
  route(app, '/admin/api/qq', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const qq = S(p.qq)
    if (qq && !/^\d{5,15}$/.test(qq)) return fail('QQ号格式不正确（5~15 位数字）')

    await db('admin').where({ id: auth.boss.id }).update({ qq, updated_at: nowStr() })
    return ok(qq !== '' ? 'QQ 绑定成功' : 'QQ 已解绑', { qq })
  })

  route(app, '/admin/api/logout', async () => ok('已退出登录'))
}
