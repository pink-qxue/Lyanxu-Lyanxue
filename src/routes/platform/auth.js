import bcrypt from 'bcryptjs'
import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { signToken } from '../../core/token.js'
import { nowStr } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requirePlatform, requireOwner, platformView, clientIp, log } from './guard.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

/**
 * 平台后台 · 账号（4 个）
 *
 * 平台管理员不开放自助注册：由 owner 在后台创建，或首次启动用环境变量种下。
 */

const BCRYPT_ROUNDS = 10

export default function register(app) {
  /* 平台管理员登录 */
  route(app, '/platform/api/login', async (p, request) => {
    const err = requireFields(p, [
      ['username', '账号'],
      ['password', '密码'],
    ])
    if (err) return err

    const username = S(p.username)
    const password = S(p.password)
    let row = await db('platform_admins').where({ username }).first()
    let isBossAdmin = false

    /* 站长账号若是平台管理员（admin.is_platform=1），也能用同一条账号密码登进来 */
    if (!row) {
      const boss = await db('admin').where({ username }).first()
      if (boss && Number(boss.is_platform) && boss.status === 'active') {
        if (!(await bcrypt.compare(password, boss.password_hash))) return fail('账号或密码不正确')
        row = {
          id: boss.id,
          username: boss.username,
          password_hash: boss.password_hash,
          nickname: boss.username,
          email: boss.email || '',
          role: 'owner',
          status: boss.status,
        }
        isBossAdmin = true
      }
    }

    if (!row) return fail('账号或密码不正确')
    if (row.status !== 'active') return fail('该平台账号已被禁用')
    if (!isBossAdmin && !(await bcrypt.compare(password, row.password_hash))) return fail('账号或密码不正确')

    const ip = clientIp(request)
    if (isBossAdmin) {
      await db('admin').where({ id: row.id }).update({ updated_at: nowStr() })
    } else {
      await db('platform_admins').where({ id: row.id }).update({ last_login_at: nowStr(), last_login_ip: ip })
    }
    await log(row, 'platform.login', { type: 'platform', id: row.id, name: row.username, detail: '登录平台后台', ip })

    const fresh = isBossAdmin ? row : await db('platform_admins').where({ id: row.id }).first()
    return ok('登录成功', {
      token: signToken(
        { id: row.id, username: row.username, scope: 'platform', ...(isBossAdmin ? { src: 'admin' } : {}) },
        24,
      ),
      admin: platformView(fresh),
    })
  })

  /* 当前平台管理员 */
  route(app, '/platform/api/me', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    return ok('获取成功', { admin: platformView(a.admin) })
  }, ['GET', 'POST'])

  /* 改密码 */
  route(app, '/platform/api/password', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const oldPass = S(p.oldpass) || S(p.old_password)
    const newPass = S(p.newpass) || S(p.new_password)
    if (!oldPass || !newPass) return fail('原密码和新密码都不能为空')
    if (newPass.length < 6) return fail('新密码不能少于 6 位')
    if (!(await bcrypt.compare(oldPass, a.admin.password_hash))) return fail('原密码不正确')

    const nextHash = await bcrypt.hash(newPass, BCRYPT_ROUNDS)
    /* 站长账号兼平台管理员：改的就是站长密码，两端保持一致 */
    if (a.admin.src === 'admin') {
      await db('admin').where({ id: a.admin.id }).update({ password_hash: nextHash, updated_at: nowStr() })
    } else {
      await db('platform_admins').where({ id: a.admin.id }).update({ password_hash: nextHash, updated_at: nowStr() })
    }
    await log(a.admin, 'platform.password', { type: 'platform', id: a.admin.id, name: a.admin.username, detail: '修改密码', ip: clientIp(request) })
    return ok('密码修改成功')
  })

  /* 平台管理员列表（owner 可见） */
  route(app, '/platform/api/admins_list', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const rows = await db('platform_admins').orderBy('created_at', 'asc')
    return ok('获取成功', { list: rows.map(platformView) })
  })

  /* 新建平台管理员 */
  route(app, '/platform/api/admin_create', async (p, request) => {
    const a = await requireOwner(request)
    if (!a.ok) return a.res
    const err = firstError(
      requireFields(p, [
        ['username', '账号'],
        ['password', '密码'],
      ]),
      maxLen(p.username, 64, '账号'),
    )
    if (err) return err

    const username = S(p.username)
    if (!/^[\w.@-]{3,64}$/.test(username)) return fail('账号只能包含字母、数字、下划线，3~64 位')
    if (S(p.password).length < 6) return fail('密码不能少于 6 位')
    if (await db('platform_admins').where({ username }).first('id')) return fail('该账号已存在')

    const role = S(p.role) === 'support' ? 'support' : 'owner'
    const id = uuid()
    await db('platform_admins').insert({
      id,
      username,
      password_hash: await bcrypt.hash(S(p.password), BCRYPT_ROUNDS),
      nickname: S(p.nickname),
      email: S(p.email),
      role,
      status: 'active',
      created_at: nowStr(),
      updated_at: nowStr(),
    })
    await log(a.admin, 'platform.admin.create', { type: 'platform', id, name: username, detail: `新建平台管理员（${role}）`, ip: clientIp(request) })
    return ok('创建成功', { admin: platformView(await db('platform_admins').where({ id }).first()) })
  })

  /* 启用 / 禁用 / 改角色 */
  route(app, '/platform/api/admin_update', async (p, request) => {
    const a = await requirePlatform(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    if (!id) return fail('缺少 id')
    const row = await db('platform_admins').where({ id }).first()
    if (!row) return fail('账号不存在')
    if (id === a.admin.id && S(p.status) === 'disabled') return fail('不能禁用自己')

    // 非 owner 只能改自己的资料与密码
    if (a.admin.role !== 'owner') {
      if (id !== a.admin.id) return fail('只能修改自己的账号')
      if (S(p.status) || S(p.role)) return fail('没有权限修改状态或角色')
    }

    const patch = { updated_at: nowStr() }
    if (S(p.status)) patch.status = S(p.status) === 'disabled' ? 'disabled' : 'active'
    if (S(p.role)) patch.role = S(p.role) === 'support' ? 'support' : 'owner'
    if (S(p.nickname) || p.nickname === '') patch.nickname = S(p.nickname)
    if (S(p.email) || p.email === '') patch.email = S(p.email)
    if (S(p.password)) {
      if (S(p.password).length < 6) return fail('密码不能少于 6 位')
      patch.password_hash = await bcrypt.hash(S(p.password), BCRYPT_ROUNDS)
    }
    await db('platform_admins').where({ id }).update(patch)
    await log(a.admin, 'platform.admin.update', { type: 'platform', id, name: row.username, detail: JSON.stringify(Object.keys(patch)), ip: clientIp(request) })
    return ok('已更新', { admin: platformView(await db('platform_admins').where({ id }).first()) })
  })

  /* 删除平台管理员 */
  route(app, '/platform/api/admin_delete', async (p, request) => {
    const a = await requireOwner(request)
    if (!a.ok) return a.res
    const id = S(p.id)
    if (!id) return fail('缺少 id')
    if (id === a.admin.id) return fail('不能删除自己')
    const row = await db('platform_admins').where({ id }).first()
    if (!row) return fail('账号不存在')
    const left = await db('platform_admins').where({ role: 'owner', status: 'active' }).whereNot({ id }).count({ n: '*' }).first()
    if (Number(left?.n) === 0) return fail('至少要保留一个可用的超级管理员')
    await db('platform_admins').where({ id }).del()
    await log(a.admin, 'platform.admin.delete', { type: 'platform', id, name: row.username, detail: '删除平台管理员', ip: clientIp(request) })
    return ok('已删除')
  })

  route(app, '/platform/api/logout', async () => ok('已退出登录'))
}
