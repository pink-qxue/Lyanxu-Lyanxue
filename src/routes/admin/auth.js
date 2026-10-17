import bcrypt from 'bcryptjs'
import db from '../../db.js'
import { ok, fail, strBool } from '../../core/response.js'
import { route } from '../../core/route.js'
import { signToken } from '../../core/token.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireBoss, appOf } from './guard.js'
import { requireFields, maxLen, firstError, S } from '../../core/validate.js'

const BCRYPT_ROUNDS = 10

const bossView = (b) => ({
  id: b.id,
  username: b.username,
  email: b.email || '',
  qq: b.qq || '',
  vip: strBool(!!b.vip_expires_at && new Date(String(b.vip_expires_at).replace(' ', 'T')).getTime() > Date.now()),
  viptime: b.vip_expires_at ? unix(b.vip_expires_at) : 0,
  created: unix(b.created_at),
})

export default function register(app) {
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
    return ok('登录成功', {
      token: signToken({ id: boss.id, username: boss.username }),
      admin: bossView(boss),
      apps: apps.map(appOf),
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

    return ok('注册成功', { token: signToken({ id, username }), admin: bossView(await db('admin').where({ id }).first()), apps: [] })
  })

  /* 当前站长 */
  route(app, '/admin/api/me', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const apps = await db('api_apps').where({ admin_id: auth.boss.id }).orderBy('created_at', 'asc')
    return ok('获取成功', { admin: bossView(auth.boss), apps: apps.map(appOf) })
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

  route(app, '/admin/api/logout', async () => ok('已退出登录'))
}
