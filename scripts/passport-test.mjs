/**
 * 澜枢通行证接入联调（不碰真实通行证服务）
 *
 * 自己起一个 mock 通行证服务（/passport/login、/passport/verify、/passport/health），
 * 再用一份**拷贝的 sqlite 库**起一个独立后端进程，验证站长侧的整条链路：
 *
 *   1. 通行证关闭时不显示入口
 *   2. 通行证登录 → 首次懒注册 → 二次登录复用同一档案
 *   3. 用户名与本站老账号冲突时自动加后缀，绝不接管老账号
 *   4. 通行证令牌换本站会话（SDK / SSO 路径）
 *   5. 存量站长绑定 / 解绑（解绑必须验本站密码）
 *   6. 绑定冲突（一个通行证只能绑一个站长账号）
 *   7. 通行证 token 不能当本站令牌用（两套令牌隔离）
 *
 * 用法：node scripts/passport-test.mjs
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MOCK_PORT = 3298
const APP_PORT = 3299
const BASE = `http://127.0.0.1:${APP_PORT}`
const MOCK = `http://127.0.0.1:${MOCK_PORT}`

let pass = 0
let fail = 0
const fails = []

function ok(name, cond, extra = '') {
  if (cond) {
    pass++
    console.log('  ✓', name)
  } else {
    fail++
    fails.push(name + (extra ? ' — ' + extra : ''))
    console.log('  ✗', name, extra)
  }
}

/* ------------------------------------------------------------------ *
 * mock 通行证服务
 * ------------------------------------------------------------------ */
const accounts = new Map() // username → { password, uid }
const tokens = new Map() // token → username
let seq = 0

function addAccount(username, password) {
  seq += 1
  const uid = 'U' + String(90000000 + seq).slice(-8)
  accounts.set(username, { password, uid })
  return uid
}

function issue(username) {
  const token = crypto.randomBytes(24).toString('hex')
  tokens.set(token, username)
  return token
}

const mockServer = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const send = (code, body) => {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(body))
  }

  if (url.pathname === '/passport/health') {
    return send(200, { ok: true, service: 'mock-passport', db: 'connected' })
  }

  if (url.pathname === '/passport/login' && req.method === 'POST') {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      let body = {}
      try {
        body = JSON.parse(raw || '{}')
      } catch {
        /* 忽略 */
      }
      const name = String(body.username || '')
      const acc = accounts.get(name)
      if (!acc || acc.password !== String(body.password || '')) return send(401, { error: '账号或密码错误' })
      return send(200, { token: issue(name), user: { username: name, uid: acc.uid } })
    })
    return
  }

  if (url.pathname === '/passport/verify') {
    const name = tokens.get(url.searchParams.get('token') || '')
    if (!name) return send(200, { valid: false })
    const acc = accounts.get(name)
    return send(200, { valid: true, user: { username: name, uid: acc.uid } })
  }

  return send(404, { error: 'not found' })
})

/* ------------------------------------------------------------------ *
 * 被测算站接口
 * ------------------------------------------------------------------ */
async function api(p, body = {}, token) {
  const headers = { 'content-type': 'application/x-www-form-urlencoded' }
  if (token) headers.authorization = 'Bearer ' + token
  const r = await fetch(BASE + p, {
    method: 'POST',
    headers,
    body: new URLSearchParams(
      Object.entries(body)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)]),
    ).toString(),
  })
  const text = await r.text()
  try {
    return JSON.parse(text)
  } catch {
    return { code: '-1', msg: 'non-json: ' + text.slice(0, 80) }
  }
}

async function waitReady(timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const r = await fetch(BASE + '/admin/api/passport_config')
      if (r.ok) return true
    } catch {
      /* 还没起来 */
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  return false
}

const TEST_DB = path.join(ROOT, 'data', 'passport-test.db')

function prepareDb() {
  const src = path.join(ROOT, 'data', 'relay.db')
  fs.mkdirSync(path.dirname(TEST_DB), { recursive: true })
  if (fs.existsSync(src)) fs.copyFileSync(src, TEST_DB)
  for (const ext of ['-wal', '-shm']) {
    if (fs.existsSync(src + ext)) fs.copyFileSync(src + ext, TEST_DB + ext)
  }
}

function cleanupDb() {
  for (const f of [TEST_DB, TEST_DB + '-wal', TEST_DB + '-shm']) {
    try {
      if (fs.existsSync(f)) fs.unlinkSync(f)
    } catch {
      /* 忽略 */
    }
  }
}

async function main() {
  await new Promise((r) => mockServer.listen(MOCK_PORT, '127.0.0.1', r))
  addAccount('lyan', 'pw123456')
  addAccount('admin', 'pw123456') // 与本站老账号同名，用来验冲突处理
  addAccount('third', 'pw123456')

  prepareDb()

  const child = spawn(process.execPath, ['src/index.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(APP_PORT),
      HOST: '127.0.0.1',
      DB_CLIENT: 'sqlite',
      SQLITE_FILE: './data/passport-test.db',
      PASSPORT_BASE: MOCK,
      TOKEN_SECRET: 'passport-test-secret',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  let stderr = ''
  child.stderr.on('data', (d) => (stderr += d))

  try {
    const ready = await waitReady()
    if (!ready) throw new Error('后端未就绪：\n' + stderr.slice(-500))

    console.log('\n== 入口开关 ==')
    const cfg = await api('/admin/api/passport_config', {})
    ok('配置接口可用', cfg.code === '1', cfg.msg)
    ok('通行证已开启', cfg.enabled === 'true', String(cfg.enabled))
    ok('返回服务地址', cfg.base === MOCK, cfg.base)

    console.log('\n== 通行证登录 ==')
    const bad = await api('/admin/api/passport_login', { username: 'lyan', password: 'wrong' })
    ok('错误密码被拒', bad.code === '-1', bad.msg)
    ok('透传通行证中文提示', String(bad.msg).includes('账号或密码错误'), bad.msg)

    const l1 = await api('/admin/api/passport_login', { username: 'lyan', password: 'pw123456' })
    ok('通行证登录成功', l1.code === '1' && !!l1.token, l1.msg)
    ok('首次登录提示建档', String(l1.msg).includes('首次登录'), l1.msg)
    ok('本地账号名沿用通行证用户名', l1.admin?.username === 'lyan', l1.admin?.username)
    ok('站长为已绑定状态', l1.admin?.passport === 'true', l1.admin?.passport)
    ok('不向前端暴露 passport_uid', l1.admin?.passport_uid === undefined, JSON.stringify(l1.admin))

    const me = await api('/admin/api/me', {}, l1.token)
    ok('通行证会话可访问站长接口', me.code === '1', me.msg)
    const firstId = l1.admin.id

    const l2 = await api('/admin/api/passport_login', { username: 'lyan', password: 'pw123456' })
    ok('二次登录复用同一站长档案', l2.admin?.id === firstId, `${l2.admin?.id} vs ${firstId}`)
    ok('二次登录不再是首次建档', !String(l2.msg).includes('首次登录'), l2.msg)

    console.log('\n== 同名冲突 ==')
    const dup = await api('/admin/api/passport_login', { username: 'admin', password: 'pw123456' })
    ok('同名通行证账号可登录', dup.code === '1', dup.msg)
    ok('生成带后缀的本地账号', /^admin_p/.test(dup.admin?.username || ''), dup.admin?.username)
    ok('没有接管本站老 admin', dup.admin?.id !== 'admin', dup.admin?.id)

    const old = await api('/admin/api/login', { username: 'admin', password: 'admin123' })
    ok('老账号密码登录仍可用', old.code === '1', old.msg)
    ok('老账号仍未被绑定', old.admin?.passport === 'false', old.admin?.passport)

    console.log('\n== 令牌换会话（SDK / SSO） ==')
    const ptoken = issue('third')
    const viaToken = await api('/admin/api/passport_token', { token: ptoken })
    ok('通行证令牌可换本站会话', viaToken.code === '1' && !!viaToken.token, viaToken.msg)
    ok('换来的会话是 third 档案', viaToken.admin?.username === 'third', viaToken.admin?.username)

    const badToken = await api('/admin/api/passport_token', { token: 'deadbeef' })
    ok('无效令牌被拒', badToken.code === '-1', badToken.msg)

    const emptyToken = await api('/admin/api/passport_token', {})
    ok('缺令牌被拒', emptyToken.code === '-1', emptyToken.msg)

    console.log('\n== 存量站长绑定 / 解绑 ==')
    /* lyan 前面登录时已自动建过一个空档案，这次绑到本站老账号上，顺带验「接管空档案」 */
    const bind1 = await api('/admin/api/passport_bind', { username: 'lyan', password: 'pw123456' }, old.token)
    ok('绑定通行证成功', bind1.code === '1', bind1.msg)
    ok('接管此前的空档案', String(bind1.msg).includes('空档案'), bind1.msg)
    ok('绑定后标记为已绑定', bind1.admin?.passport === 'true', bind1.admin?.passport)

    const reLogin = await api('/admin/api/login', { username: 'admin', password: 'admin123' })
    ok('绑定不影响本站密码登录', reLogin.code === '1', reLogin.msg)

    const crossLogin = await api('/admin/api/passport_login', { username: 'lyan', password: 'pw123456' })
    ok('绑定后用通行证登进老账号', crossLogin.admin?.id === reLogin.admin?.id, `${crossLogin.admin?.id} vs ${reLogin.admin?.id}`)

    const conflict = await api('/admin/api/passport_bind', { username: 'third', password: 'pw123456' }, reLogin.token)
    ok('已绑定的账号不能改绑', conflict.code === '-1', conflict.msg)

    /* 一个通行证不能绑两个已有应用的站长：老账号名下有应用，新账号来抢应当被拒 */
    const reg = await api('/admin/api/register', { username: 'bindtest', password: 'test123456' })
    ok('新建测试站长', reg.code === '1', reg.msg)
    const steal = await api('/admin/api/passport_bind', { username: 'lyan', password: 'pw123456' }, reg.token)
    ok('一个通行证不能绑两个有应用的站长', steal.code === '-1', steal.msg)

    const noPass = await api('/admin/api/passport_unbind', {}, reLogin.token)
    ok('解绑要先验本站密码', noPass.code === '-1', noPass.msg)

    const wrongPass = await api('/admin/api/passport_unbind', { password: 'nope' }, reLogin.token)
    ok('本站密码错不能解绑', wrongPass.code === '-1', wrongPass.msg)

    const unbind = await api('/admin/api/passport_unbind', { password: 'admin123' }, reLogin.token)
    ok('解绑成功', unbind.code === '1', unbind.msg)
    ok('解绑后标记为未绑定', unbind.admin?.passport === 'false', unbind.admin?.passport)

    const status = await api('/admin/api/passport_status', {}, reLogin.token)
    ok('状态接口返回未绑定', status.code === '1' && status.bound === 'false', JSON.stringify(status))

    console.log('\n== 令牌隔离 ==')
    const fake = await api('/admin/api/me', {}, ptoken)
    ok('通行证令牌不能当本站令牌', fake.code === '-1', fake.msg)

    const anon = await api('/admin/api/passport_status', {})
    ok('匿名拿不到绑定状态', anon.code === '-1', anon.msg)

    console.log('\n== 关闭通行证 ==')
    const offChild = spawn(process.execPath, ['src/index.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(APP_PORT + 1),
        HOST: '127.0.0.1',
        DB_CLIENT: 'sqlite',
        SQLITE_FILE: './data/passport-test.db',
        PASSPORT_BASE: '',
        TOKEN_SECRET: 'passport-test-secret',
      },
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    try {
      const deadline = Date.now() + 25000
      let ready2 = false
      while (Date.now() < deadline) {
        try {
          const r = await fetch(`http://127.0.0.1:${APP_PORT + 1}/admin/api/passport_config`)
          if (r.ok) {
            ready2 = true
            break
          }
        } catch {
          /* 等 */
        }
        await new Promise((r) => setTimeout(r, 300))
      }
      ok('关闭后服务仍可启动', ready2)
      if (ready2) {
        const c2 = await (await fetch(`http://127.0.0.1:${APP_PORT + 1}/admin/api/passport_config`)).json()
        ok('PASSPORT_BASE 为空时入口关闭', c2.enabled === 'false', String(c2.enabled))
        const off = await fetch(`http://127.0.0.1:${APP_PORT + 1}/admin/api/passport_login`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ username: 'lyan', password: 'pw123456' }).toString(),
        }).then((r) => r.json())
        ok('入口关闭时登录接口明确拒绝', off.code === '-1' && String(off.msg).includes('未开启'), off.msg)
      }
    } finally {
      offChild.kill()
    }
  } finally {
    child.kill()
    mockServer.close()
    cleanupDb()
  }

  console.log(`\n结果：${pass} 通过 / ${fail} 失败`)
  if (fail) {
    console.log('\n失败项：')
    for (const f of fails) console.log(' -', f)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('\n联调脚本异常：', err.message)
  mockServer.close()
  cleanupDb()
  process.exit(1)
})
