import bcrypt from 'bcryptjs'
import db from '../../db.js'
import { ok, fail, closed, banned, strBool, exists } from '../../core/response.js'
import { locateApp, resolveApp, member, checkKey, bossIsVip, userIsVip } from '../../core/scope.js'
import { route } from '../../core/route.js'
import { nowStr, today, unix, fmt, vipPlus, vipReduce } from '../../core/time.js'
import { uuid, randomDigits, randomPassword } from '../../core/ids.js'
import { addCoin, spendCoin } from '../../core/coin.js'
import { sendMail, codeMail } from '../../core/mail.js'
import { requireFields, maxLen, oneOf, positiveInt, firstError, S } from '../../core/validate.js'

/**
 * §5.2 用户系统（17 个）
 */

const CODE_TTL_MIN = 10
const BCRYPT_ROUNDS = 10

/** 校验并消费验证码 */
async function consumeCode(app, { email, code, purpose }) {
  const row = await db('verify_codes')
    .where({ app_id: app.id, email: S(email), purpose, code: S(code) })
    .whereNull('used_at')
    .where('expires_at', '>', nowStr())
    .orderBy('created_at', 'desc')
    .first()
  if (!row) return false
  const affected = await db('verify_codes').where({ id: row.id }).whereNull('used_at').update({ used_at: nowStr() })
  return affected > 0
}

async function issueCode(app, { email, purpose }) {
  const recent = await db('verify_codes')
    .where({ app_id: app.id, email: S(email), purpose })
    .whereNull('used_at')
    .where('created_at', '>', fmt(new Date(Date.now() - 60 * 1000)))
    .first()
  if (recent) return { ok: false, res: fail('发送过于频繁，请 60 秒后再试') }

  const code = randomDigits(6)
  const expires = new Date(Date.now() + CODE_TTL_MIN * 60 * 1000)
  await db('verify_codes').insert({
    id: uuid(),
    app_id: app.id,
    email: S(email),
    purpose,
    code,
    expires_at: fmt(expires),
    used_at: null,
    created_at: nowStr(),
  })
  return { ok: true, code }
}

export default function register(app) {
  /* ---------------- 验证码 ---------------- */
  route(app, '/api/user_obtain_code', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['email', '邮箱']])
    if (err) return err
    const email = S(p.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('邮箱格式不正确')

    const issued = await issueCode(s.app, { email, purpose: 'register' })
    if (!issued.ok) return issued.res

    const mail = codeMail({ appName: s.app.name, code: issued.code, minutes: CODE_TTL_MIN, purpose: '注册' })
    const r = await sendMail(s.app, { to: email, ...mail })
    if (!r.sent && !r.dev) return fail(`验证码发送失败：${r.error || 'SMTP 未配置'}`)
    return ok('验证码已发送，请查收邮箱')
  })

  /* ---------------- 注册（§5.2.1 严格按序） ---------------- */
  route(app, '/api/user_api_register', async (p) => {
    // 1. 应用与站长
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const appRow = s.app

    // 2. 注册开关
    if (!Number(appRow.register_enabled)) return closed(appRow.register_closed_msg || '注册功能已关闭')

    // 3. 仅会员可注册（站长会员）
    if (Number(appRow.register_vip_only) && !bossIsVip(s.boss)) {
      return fail('该功能只限于会员用户使用')
    }

    // 4. 参数
    const err = firstError(
      requireFields(p, [
        ['user', '账号'],
        ['pass', '密码'],
      ]),
      maxLen(p.user, 64, '账号'),
    )
    if (err) return err
    const username = S(p.user)
    const password = S(p.pass)
    if (password.length < 6) return fail('密码不能少于 6 位')
    if (!/^[\w\u4e00-\u9fa5.@-]{2,64}$/.test(username)) return fail('账号包含非法字符')

    // 5. 重名
    const dup = await db('app_users').where({ app_id: appRow.id, username }).first('id')
    if (dup) return fail('该账号已注册')

    // 6. 验证码（传了 code 就必须校验通过）
    if (exists(p.code)) {
      if (!exists(p.email)) return fail('邮箱不能为空')
      const pass = await consumeCode(appRow, { email: p.email, code: p.code, purpose: 'register' })
      if (!pass) return fail('验证码不正确或已过期')
    }

    // 7. 建用户
    const bonus = Number(appRow.register_bonus) || 0
    const userId = uuid()
    await db('app_users').insert({
      id: userId,
      app_id: appRow.id,
      username,
      password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      nickname: S(p.name) || username,
      email: S(p.email),
      qq: S(p.QQ),
      autograph: '',
      coin: bonus,
      vip_expires_at: null,
      banned_until: null,
      status: 'active',
      created_at: nowStr(),
      updated_at: nowStr(),
    })

    // 8. 赠送金币流水
    if (bonus > 0) {
      await db('app_coins').insert({
        id: uuid(),
        app_id: appRow.id,
        user_id: userId,
        delta: bonus,
        balance: bonus,
        type: 'register',
        memo: '注册赠送',
        created_at: nowStr(),
      })
    }

    // 9. 注册打点
    await db('stats').insert({
      id: uuid(),
      app_id: appRow.id,
      kind: 'register',
      user_id: userId,
      occurred_on: today(),
      created_at: nowStr(),
    })

    // 10.
    return ok('注册成功')
  })

  /* ---------------- 找回密码 ---------------- */
  route(app, '/api/user_retrieve_email', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['email', '邮箱']])
    if (err) return err

    const row = await db('app_users').where({ app_id: s.app.id, email: S(p.email) }).first()
    if (!row) return fail('该邮箱未注册')

    const newPass = randomPassword(8)
    await db('app_users')
      .where({ id: row.id })
      .update({ password_hash: await bcrypt.hash(newPass, BCRYPT_ROUNDS), updated_at: nowStr() })

    const mail = {
      subject: `【${s.app.name || '居流后台'}】密码已重置`,
      text: `您的账号 ${row.username} 新密码为：${newPass}，请登录后立即修改。`,
      html: `<div style="font-family:system-ui,sans-serif">
        <h3>密码已重置</h3>
        <p>账号：<b>${row.username}</b></p>
        <p>新密码：<b style="font-size:20px;letter-spacing:2px">${newPass}</b></p>
        <p style="color:#94a3b8;font-size:13px">请登录后立即修改密码。</p>
      </div>`,
    }
    const r = await sendMail(s.app, { to: S(p.email), ...mail })
    if (!r.sent && !r.dev) return fail(`找回邮件发送失败：${r.error || 'SMTP 未配置'}`)
    return ok('密码已重置，请查收邮件')
  })

  /* ---------------- 登录（§5.2.2） ---------------- */
  route(app, '/api/user_api_land', async (p) => {
    // 1. 应用与站长
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const appRow = s.app

    // 2. 登录开关
    if (!Number(appRow.login_enabled)) return closed(appRow.login_closed_msg || '登录功能已关闭')

    // 3. 仅会员可使用
    if (Number(appRow.app_vip_only) && !bossIsVip(s.boss)) return fail('该功能只限于会员用户使用')

    // 4. 账号密码
    const err = requireFields(p, [
      ['user', '账号'],
      ['pass', '密码'],
    ])
    if (err) return err

    const row = await db('app_users').where({ app_id: appRow.id, username: S(p.user) }).first()
    if (!row) return fail('账号或密码不正确')
    const passOk = await bcrypt.compare(S(p.pass), row.password_hash)
    if (!passOk) return fail('账号或密码不正确')

    // 5. 封禁
    const banUntil = row.banned_until ? new Date(String(row.banned_until).replace(' ', 'T')) : null
    if (banUntil && banUntil.getTime() > Date.now()) {
      return banned('账号已被封禁', unix(banUntil))
    }
    if (row.status === 'disabled') return fail('账号已被禁用')

    // 6. 今日是否已签到
    const signed = await db('stats')
      .where({ app_id: appRow.id, kind: 'sign', user_id: row.id, occurred_on: today() })
      .first('id')

    return ok('登录成功', {
      name: row.nickname || row.username,
      QQ: row.qq || '',
      email: row.email || '',
      coin: Number(row.coin) || 0,
      autograph: row.autograph || '',
      sign: strBool(!!signed),
      time: unix(row.created_at),
      vip: strBool(userIsVip(row)),
      viptime: row.vip_expires_at ? unix(row.vip_expires_at) : 0,
    })
  })

  /* ---------------- 用户列表（站长） ---------------- */
  route(app, '/api/user_obtain_list', async (p) => {
    const s = await resolveApp(p)
    if (!s.ok) return s.res

    const rows = await db('app_users').where({ app_id: s.app.id }).orderBy('created_at', 'desc')
    const list = rows.map((r) => ({
      user: r.username,
      name: r.nickname || r.username,
      QQ: r.qq || '',
      coin: Number(r.coin) || 0,
      autograph: r.autograph || '',
      join: unix(r.created_at),
      vip: strBool(userIsVip(r)),
      viptime: r.vip_expires_at ? unix(r.vip_expires_at) : 0,
      ban: strBool(!!r.banned_until && new Date(String(r.banned_until).replace(' ', 'T')).getTime() > Date.now()),
      bantime: r.banned_until ? unix(r.banned_until) : 0,
    }))
    return ok('获取成功', { list })
  })

  /* ---------------- 资料修改 ---------------- */
  route(app, '/api/user_modify_pass', async (p) => {
    // 注意：本接口的 password 是「新密码」，不能让 locateApp 拿它去校验站长密码，
    // 否则会一直返回「API不存在或账号不匹配」。
    const s = await locateApp({ appid: p.appid, backstage: p.backstage, user: p.user, pass: p.pass })
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res

    const newPass = S(p.password)
    if (newPass.length < 6) return fail('新密码不能少于 6 位')
    if (newPass === S(p.pass)) return fail('新密码不能与原密码相同')

    await db('app_users')
      .where({ id: m.user.id })
      .update({ password_hash: await bcrypt.hash(newPass, BCRYPT_ROUNDS), updated_at: nowStr() })
    return ok('密码修改成功')
  })

  route(app, '/api/user_modify_name', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = firstError(requireFields(p, [['name', '昵称']]), maxLen(p.name, 64, '昵称'))
    if (err) return err

    await db('app_users').where({ id: m.user.id }).update({ nickname: S(p.name), updated_at: nowStr() })
    return ok('修改成功')
  })

  route(app, '/api/user_modify_QQ', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const qq = S(p.QQ)
    if (qq && !/^\d{5,15}$/.test(qq)) return fail('QQ号格式不正确')

    await db('app_users').where({ id: m.user.id }).update({ qq, updated_at: nowStr() })
    return ok('修改成功')
  })

  route(app, '/api/user_modify_autograph', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = maxLen(p.autograph, 200, '个性签名')
    if (err) return err

    await db('app_users').where({ id: m.user.id }).update({ autograph: S(p.autograph), updated_at: nowStr() })
    return ok('修改成功')
  })

  /* ---------------- 改邮箱 ---------------- */
  route(app, '/api/user_modify_code', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    if (!exists(m.user.email)) return fail('当前账号未绑定邮箱')

    const issued = await issueCode(s.app, { email: m.user.email, purpose: 'change_email' })
    if (!issued.ok) return issued.res

    const mail = codeMail({ appName: s.app.name, code: issued.code, minutes: CODE_TTL_MIN, purpose: '修改邮箱' })
    const r = await sendMail(s.app, { to: m.user.email, ...mail })
    if (!r.sent && !r.dev) return fail(`验证码发送失败：${r.error || 'SMTP 未配置'}`)
    return ok('验证码已发送到当前邮箱')
  })

  route(app, '/api/user_modify_email', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = requireFields(p, [
      ['email', '新邮箱'],
      ['code', '验证码'],
    ])
    if (err) return err
    const email = S(p.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('邮箱格式不正确')

    // 验证码是发到「当前邮箱」的
    const pass = await consumeCode(s.app, { email: m.user.email, code: p.code, purpose: 'change_email' })
    if (!pass) return fail('验证码不正确或已过期')

    await db('app_users').where({ id: m.user.id }).update({ email, updated_at: nowStr() })
    return ok('邮箱修改成功')
  })

  route(app, '/api/user_change_email', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = requireFields(p, [['email', '新邮箱']])
    if (err) return err
    const email = S(p.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('邮箱格式不正确')

    await db('app_users').where({ id: m.user.id }).update({ email, updated_at: nowStr() })
    return ok('邮箱修改成功')
  })

  /* ---------------- 签到（§5.2.3） ---------------- */
  route(app, '/api/user_api_sign', async (p) => {
    // 1. 站长与应用（backstage 是站长名，不带密码）
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const appRow = s.app

    // 2. 签到开关
    if (!Number(appRow.sign_enabled)) return closed(appRow.sign_closed_msg || '签到功能已关闭')

    // 3. 终端用户身份（user + pass）
    const m = await member(appRow, p)
    if (!m.ok) return m.res
    const user = m.user

    // 3.1 封禁用户不给签到
    const banUntil = user.banned_until ? new Date(String(user.banned_until).replace(' ', 'T')) : null
    if (banUntil && banUntil.getTime() > Date.now()) return banned('账号已被封禁', unix(banUntil))

    // 4. 今日已签
    const signed = await db('stats')
      .where({ app_id: appRow.id, kind: 'sign', user_id: user.id, occurred_on: today() })
      .first('id')
    if (signed) return fail('今天已经签到过了')

    // 5. 加金币 + 流水 + 打点
    const bonus = Number(appRow.sign_bonus) || 0
    const balance = await addCoin(db, {
      app: appRow,
      userId: user.id,
      delta: bonus,
      type: 'sign',
      memo: '每日签到',
    })
    await db('stats').insert({
      id: uuid(),
      app_id: appRow.id,
      kind: 'sign',
      user_id: user.id,
      occurred_on: today(),
      created_at: nowStr(),
    })

    // 6.
    return ok('签到成功', { coin: balance })
  })

  /* ---------------- 站长改用户金币 🔑 ---------------- */
  route(app, '/api/user_api_coin', async (p) => {
    const s = await resolveApp(p)
    if (!s.ok) return s.res
    const keyErr = checkKey(s.app, p.key)
    if (keyErr) return keyErr

    const err = firstError(
      requireFields(p, [
        ['user', '终端用户'],
        ['type', '类型'],
        ['value', '数量'],
      ]),
      oneOf(p.type, ['plus', 'reduce'], '类型'),
      positiveInt(p.value, '数量'),
    )
    if (err) return err

    const target = await db('app_users').where({ app_id: s.app.id, username: S(p.user) }).first()
    if (!target) return fail('该用户不存在')

    const amount = Number(p.value)
    if (S(p.type) === 'plus') {
      const balance = await addCoin(db, {
        app: s.app,
        userId: target.id,
        delta: amount,
        type: 'admin',
        memo: `站长 ${s.boss.username} 增加`,
      })
      return ok('增加成功', { coin: balance })
    }

    const balance = await spendCoin(db, {
      app: s.app,
      userId: target.id,
      amount,
      type: 'admin',
      memo: `站长 ${s.boss.username} 扣除`,
    })
    if (balance === null) return fail('该用户金币不足')
    return ok('扣除成功', { coin: balance })
  })

  /* ---------------- 站长改用户会员 🔑 ---------------- */
  route(app, '/api/user_pening_vip', async (p) => {
    const s = await resolveApp(p)
    if (!s.ok) return s.res
    const keyErr = checkKey(s.app, p.key)
    if (keyErr) return keyErr

    const err = firstError(
      requireFields(p, [
        ['user', '终端用户'],
        ['type', '类型'],
        ['pay', '单位'],
        ['value', '数量'],
      ]),
      oneOf(p.type, ['plus', 'reduce'], '类型'),
      oneOf(p.pay, ['y', 'm', 'd', 'h'], '单位'),
      positiveInt(p.value, '数量'),
    )
    if (err) return err

    const target = await db('app_users').where({ app_id: s.app.id, username: S(p.user) }).first()
    if (!target) return fail('该用户不存在')

    const current = target.vip_expires_at
    const next =
      S(p.type) === 'plus' ? vipPlus(current, S(p.pay), p.value) : vipReduce(current, S(p.pay), p.value)

    await db('app_users')
      .where({ id: target.id })
      .update({ vip_expires_at: next ? fmt(next) : null, updated_at: nowStr() })

    return ok(S(p.type) === 'plus' ? '会员开通成功' : '会员扣除成功', {
      vip: strBool(!!next && next.getTime() > Date.now()),
      viptime: next ? unix(next) : 0,
    })
  })

  /* ---------------- 删除用户 🔑 ---------------- */
  route(app, '/api/user_api_delete', async (p) => {
    const s = await resolveApp(p)
    if (!s.ok) return s.res
    const keyErr = checkKey(s.app, p.key)
    if (keyErr) return keyErr
    const err = requireFields(p, [['user', '终端用户']])
    if (err) return err

    const target = await db('app_users').where({ app_id: s.app.id, username: S(p.user) }).first()
    if (!target) return fail('该用户不存在')

    await db.transaction(async (trx) => {
      await trx('app_coins').where({ user_id: target.id }).del()
      await trx('shop_orders').where({ user_id: target.id }).del()
      await trx('feedbacks').where({ app_id: s.app.id, user_id: target.id }).update({ user_id: null })
      await trx('app_users').where({ id: target.id }).del()
    })
    return ok('删除成功')
  })

  /* ---------------- 判断会员 ---------------- */
  route(app, '/api/user_judge_vip', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    return ok('获取成功', {
      vip: strBool(userIsVip(m.user)),
      viptime: m.user.vip_expires_at ? unix(m.user.vip_expires_at) : 0,
    })
  })
}
