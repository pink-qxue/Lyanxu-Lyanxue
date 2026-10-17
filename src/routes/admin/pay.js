import crypto from 'node:crypto'
import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, fmt, unix, vipPlus } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import config from '../../config.js'
import { requireBoss } from './guard.js'
import { requireFields, positiveInt, firstError, S } from '../../core/validate.js'

/**
 * §9 阶段6 支付（易支付 epay 契约）
 *
 * 回调：/pay/notify_url?...
 *   验签 → 只更新 status='pending' 的订单（并发安全）→ 到账会员
 */

/** 易支付签名：参数按 key 升序拼接 + key → md5 小写 */
export function epaySign(params, key = config.epay.key) {
  const filtered = Object.keys(params)
    .filter((k) => k !== 'sign' && k !== 'sign_type' && params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .sort()
  const str = filtered.map((k) => `${k}=${params[k]}`).join('&')
  return crypto.createHash('md5').update(str + key).digest('hex')
}

export default function register(app) {
  /* 创建充值订单 */
  route(app, '/admin/api/pay_create', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res

    const days = Math.trunc(Number(p.days || p.value) || 0)
    const err = firstError(positiveInt(days, '天数'))
    if (err) return err

    const moneyFen = Math.round(days * config.vipPricePerDay * 100)
    if (moneyFen <= 0) return fail('请先在服务端配置会员单价（VIP_PRICE_PER_DAY）')

    const tradeNo = `P${Date.now()}${Math.floor(Math.random() * 1000)}`
    const id = uuid()
    await db('pay_orders').insert({
      id,
      admin_id: auth.boss.id,
      money_fen: moneyFen,
      trade_no: tradeNo,
      kind: 'vip',
      amount: days,
      status: 'pending',
      created_at: nowStr(),
    })

    if (!config.epay.enable) {
      // 未接入易支付：开发模式，直接给一个模拟支付地址
      return ok('订单已创建（未接入支付，可直接模拟支付）', {
        trade_no: tradeNo,
        money: (moneyFen / 100).toFixed(2),
        pay_url: `/admin/api/pay_mock?trade_no=${tradeNo}`,
        mock: true,
      })
    }

    const params = {
      pid: config.epay.pid,
      type: S(p.paytype) || 'alipay',
      out_trade_no: tradeNo,
      notify_url: config.epay.notifyUrl,
      return_url: config.epay.returnUrl,
      name: `会员 ${days} 天`,
      money: (moneyFen / 100).toFixed(2),
    }
    params.sign = epaySign(params)
    params.sign_type = 'MD5'
    const payUrl = `${config.epay.gateway.replace(/\/$/, '')}/submit.php?${new URLSearchParams(params)}`
    return ok('订单已创建', { trade_no: tradeNo, money: params.money, pay_url: payUrl, mock: false })
  })

  /* 开发模式：模拟支付成功 */
  route(app, '/admin/api/pay_mock', async (p) => {
    if (config.epay.enable) return fail('已接入真实支付，模拟支付不可用')
    const tradeNo = S(p.trade_no)
    if (!tradeNo) return fail('缺少订单号')
    const row = await db('pay_orders').where({ trade_no: tradeNo }).first()
    if (!row) return fail('订单不存在')
    if (row.status === 'paid') return ok('订单已支付')
    await settle(tradeNo)
    return ok('模拟支付成功，会员已到账')
  })

  /* 易支付异步回调 */
  route(app, '/pay/notify_url', async (p, request) => {
    if (!config.epay.enable) return 'fail'
    const sign = S(p.sign)
    const expect = epaySign(p)
    if (sign.toLowerCase() !== expect.toLowerCase()) return 'fail'
    if (S(p.trade_status) !== 'TRADE_SUCCESS') return 'fail'

    const tradeNo = S(p.out_trade_no)
    if (!tradeNo) return 'fail'
    const row = await db('pay_orders').where({ trade_no: tradeNo }).first()
    if (!row) return 'fail'

    await settle(tradeNo)
    return 'success'
  }, ['GET', 'POST'])

  /* 我的订单 */
  route(app, '/admin/api/pay_orders', async (p, request) => {
    const auth = await requireBoss(request, p)
    if (!auth.ok) return auth.res
    const rows = await db('pay_orders').where({ admin_id: auth.boss.id }).orderBy('created_at', 'desc').limit(50)
    return ok('获取成功', {
      list: rows.map((r) => ({
        id: r.id,
        trade_no: r.trade_no,
        kind: r.kind,
        amount: r.amount,
        money: (Number(r.money_fen) / 100).toFixed(2),
        status: r.status,
        paid_at: r.paid_at ? unix(r.paid_at) : 0,
        time: unix(r.created_at),
      })),
    })
  })
}

/**
 * 结算：只更新 pending 订单（条件更新，回调重复也无害）
 * 更新成功才到账，避免重复发货
 */
async function settle(tradeNo) {
  const affected = await db('pay_orders')
    .where({ trade_no: tradeNo, status: 'pending' })
    .update({ status: 'paid', paid_at: nowStr() })
  if (!affected) return false

  const order = await db('pay_orders').where({ trade_no: tradeNo }).first()
  if (order.kind === 'vip') {
    const boss = await db('admin').where({ id: order.admin_id }).first()
    const next = vipPlus(boss.vip_expires_at, 'd', order.amount)
    await db('admin').where({ id: boss.id }).update({ vip_expires_at: next ? fmt(next) : null, updated_at: nowStr() })
  }
  return true
}
