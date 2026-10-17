import db, { ensureSchema, closeDb } from '../db.js'
import { buildApp } from '../app.js'
import { nowStr } from '../core/time.js'
import { uuid, randomRedeemCode } from '../core/ids.js'
import bcrypt from 'bcryptjs'

/**
 * 验收脚本：按 SPEC §9 的阶段验收标准逐条跑
 *   npm run test:api
 */

process.env.LOG_LEVEL = 'silent'
let pass = 0
let failCount = 0
const app = await buildApp()
await ensureSchema()

async function post(path, body = {}, headers = {}) {
  const res = await app.inject({
    method: 'POST',
    url: path,
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
    payload: new URLSearchParams(body).toString(),
  })
  let json = null
  try {
    json = JSON.parse(res.payload)
  } catch {
    /* 非 JSON（支付回调） */
  }
  return { status: res.statusCode, raw: res.payload, json }
}

function check(name, cond, extra = '') {
  if (cond) {
    pass++
    console.log(`  ✓ ${name}`)
  } else {
    failCount++
    console.log(`  ✗ ${name} ${extra}`)
  }
}

const APPID = 'demo0001'
const appRow = await db('api_apps').where({ appid: APPID }).first()
const KEY = appRow.secret

async function main() {
  console.log('\n【阶段 1】地基')
  const empty = await post('/api/notice_obtain', { user: '', appid: '' })
  check('表单编码可解析 + 空参数返回 code:-1', empty.status === 200 && empty.json?.code === '-1', empty.raw)
  check('code 是字符串', typeof empty.json?.code === 'string')

  const noPhp = await post('/api/notice_obtain', { user: 'admin', appid: APPID })
  check('干净路径（无后缀）可直接调用', noPhp.json?.code === '1', noPhp.raw)

  const phpGone = await post('/api/notice_obtain' + '.' + 'php', { user: 'admin', appid: APPID })
  check('旧的 .php 路径已下线（返回接口不存在）', phpGone.json?.code === '-1', phpGone.raw)

  console.log('\n【阶段 2】核心闭环')
  const uname = `t${Date.now().toString().slice(-8)}`
  const reg = await post('/api/user_api_register', {
    backstage: 'admin',
    appid: APPID,
    user: uname,
    pass: '123456',
    name: '测试用户',
    QQ: '123456',
  })
  check('注册成功', reg.json?.code === '1', reg.raw)

  const regDup = await post('/api/user_api_register', { backstage: 'admin', appid: APPID, user: uname, pass: '123456' })
  check('重复注册被拒', regDup.json?.code === '-1', regDup.raw)

  const login = await post('/api/user_api_land', { backstage: 'admin', appid: APPID, user: uname, pass: '123456' })
  check('登录成功且赠送金币 100', login.json?.code === '1' && login.json?.coin === 100, login.raw)
  check('登录返回 sign=false', login.json?.sign === 'false', String(login.json?.sign))
  check('登录返回 viptime 为秒级整数', typeof login.json?.viptime === 'number')

  const sign = await post('/api/user_api_sign', { backstage: 'admin', appid: APPID, user: uname, pass: '123456' })
  check('签到成功，金币 100→110', sign.json?.code === '1' && sign.json?.coin === 110, sign.raw)

  const signAgain = await post('/api/user_api_sign', { backstage: 'admin', appid: APPID, user: uname, pass: '123456' })
  check('重复签到被拒', signAgain.json?.code === '-1', signAgain.raw)

  // 卡密：直接插一张，避免污染演示数据
  const code = randomRedeemCode()
  await db('redeem_codes').insert({
    id: uuid(),
    app_id: appRow.id,
    code,
    batch_no: 'TEST',
    kind: 'coin',
    amount: 500,
    status: 'unused',
    created_at: nowStr(),
  })
  const use = await post('/api/dense_api_use', { backstage: 'admin', appid: APPID, user: uname, pass: '123456', dense: code })
  check('卡密兑换成功 110→610', use.json?.code === '1' && use.json?.coin === 610, use.raw)

  const useAgain = await post('/api/dense_api_use', { backstage: 'admin', appid: APPID, user: uname, pass: '123456', dense: code })
  check('同一张卡重复使用被拒', useAgain.json?.code === '-1', useAgain.raw)

  const wrongPass = await post('/api/user_api_land', { backstage: 'admin', appid: APPID, user: uname, pass: 'badpass' })
  check('错误密码被拒', wrongPass.json?.code === '-1', wrongPass.raw)

  console.log('\n【阶段 4】商城')
  const oneCoin = await db('shop_items').where({ app_id: appRow.id, price: 1 }).first()
  const buy1 = await post('/api/shop_api_buy', { backstage: 'admin', appid: APPID, user: uname, pass: '123456', id: oneCoin.id })
  check('1 金币商品至少扣 1 金币（不打成 0）', buy1.json?.code === '1' && buy1.json?.paid === 1, buy1.raw)

  const vipItem = await db('shop_items').where({ app_id: appRow.id, kind: 'vip' }).first()
  const buyVip = await post('/api/shop_api_buy', { backstage: 'admin', appid: APPID, user: uname, pass: '123456', id: vipItem.id })
  check('会员商品购买成功并发货', buyVip.json?.code === '1' && buyVip.json?.days === 7, buyVip.raw)
  check('买完变成会员', buyVip.json?.vip === 'true', buyVip.raw)

  // 会员折扣：原价 500 × 0.8 = 400
  await db('app_users').where({ app_id: appRow.id, username: uname }).update({ coin: 5000 })
  const buyVip2 = await post('/api/shop_api_buy', { backstage: 'admin', appid: APPID, user: uname, pass: '123456', id: vipItem.id })
  check('会员折扣生效（500×0.8=400）', buyVip2.json?.paid === 400, buyVip2.raw)

  // 库存并发
  const stockItem = {
    id: uuid(),
    app_id: appRow.id,
    name: '限量 1 件',
    kind: 'text',
    price: 1,
    stock: 1,
    sold: 0,
    vip_discount: 1,
    deliver_text: 'LIMITED',
    intro: '',
    image: '',
    status: 'on_sale',
    created_at: nowStr(),
    updated_at: nowStr(),
  }
  await db('shop_items').insert(stockItem)
  const [b1, b2] = await Promise.all([
    post('/api/shop_api_buy', { backstage: 'admin', appid: APPID, user: uname, pass: '123456', id: stockItem.id }),
    post('/api/shop_api_buy', { backstage: 'admin', appid: APPID, user: uname, pass: '123456', id: stockItem.id }),
  ])
  const okCount = [b1, b2].filter((r) => r.json?.code === '1').length
  check('库存 1 件并发下单只有一人成功', okCount === 1, `成功 ${okCount} 次`)

  console.log('\n【阶段 5】管理端')
  const badLogin = await post('/admin/api/login', { username: 'admin', password: 'wrong' })
  check('管理端错误密码被拒', badLogin.json?.code === '-1', badLogin.raw)

  const adminLogin = await post('/admin/api/login', { username: 'admin', password: 'admin123' })
  check('管理端登录拿到 token', adminLogin.json?.code === '1' && !!adminLogin.json?.token, adminLogin.raw)

  const token = adminLogin.json.token
  const list = await post('/admin/api/user_list', { appid: APPID }, { authorization: `Bearer ${token}` })
  check('管理端用户列表可用', list.json?.code === '1' && list.json.list?.length > 0, list.raw)

  const stats = await post('/admin/api/statistics_obtain', { appid: APPID }, { authorization: `Bearer ${token}` })
  check('统计接口返回各项指标', stats.json?.code === '1' && stats.json.dayregister >= 1, stats.raw)

  const gen = await post('/admin/api/dense_api_establish', { appid: APPID, type: 'coin', amount: 100, count: 3 }, { authorization: `Bearer ${token}` })
  check('批量生成卡密', gen.json?.code === '1' && gen.json.count === 3, gen.raw)

  console.log(`\n结果：${pass} 通过 / ${failCount} 失败\n`)
  await app.close()
  await closeDb()
  process.exit(failCount ? 1 : 0)
}

main().catch(async (err) => {
  console.error(err)
  await app.close().catch(() => {})
  await closeDb().catch(() => {})
  process.exit(1)
})
