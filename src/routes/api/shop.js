import db from '../../db.js'
import { ok, fail, closed, strBool } from '../../core/response.js'
import { locateApp, member, userIsVip } from '../../core/scope.js'
import { route } from '../../core/route.js'
import { nowStr, fmt, unix, vipPlus } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { spendCoin } from '../../core/coin.js'
import { requireFields, S } from '../../core/validate.js'

/**
 * §5.4 商城（4 个）
 */

const itemView = (r) => ({
  id: r.id,
  name: r.name,
  coin: Number(r.price) || 0,
  stock: Number(r.stock),
  sold: Number(r.sold) || 0,
  type: r.kind,
  tips: r.kind === 'vip' ? String(r.deliver_text || '') : '',
  fracture: Number(r.vip_discount) || 1,
  introduce: r.intro || '',
})

export default function register(app) {
  /* 商品列表 */
  route(app, '/api/shop_api_list', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    if (!Number(s.app.shop_enabled)) return closed(s.app.shop_closed_msg || '商城功能已关闭')

    const rows = await db('shop_items')
      .where({ app_id: s.app.id, status: 'on_sale' })
      .orderBy('created_at', 'desc')
    return ok('获取成功', { list: rows.map(itemView) })
  })

  /* 商品详情 */
  route(app, '/api/shop_api_details', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '商品ID']])
    if (err) return err

    const row = await db('shop_items').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!row) return fail('商品不存在')
    return ok('获取成功', itemView(row))
  })

  /* 搜索 */
  route(app, '/api/shop_api_search', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const kw = S(p.keyword)
    if (!kw) return ok('获取成功', { list: [] })

    const rows = await db('shop_items')
      .where({ app_id: s.app.id, status: 'on_sale' })
      .where((q) => q.where('name', 'like', `%${kw}%`).orWhere('intro', 'like', `%${kw}%`))
      .orderBy('created_at', 'desc')
    return ok('获取成功', { list: rows.map(itemView) })
  })

  /* ---------------- 购买（§5.4.1 单事务） ---------------- */
  route(app, '/api/shop_api_buy', async (p) => {
    // 1. 站长与应用
    const s = await locateApp(p)
    if (!s.ok) return s.res
    if (!Number(s.app.shop_enabled)) return closed(s.app.shop_closed_msg || '商城功能已关闭')

    // 2. 终端用户
    const m = await member(s.app, p)
    if (!m.ok) return m.res
    const err = requireFields(p, [['id', '商品ID']])
    if (err) return err

    // 3. 商品
    const item = await db('shop_items').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!item) return fail('商品不存在')
    if (item.status !== 'on_sale') return fail('商品已下架')

    // 4. 价格：会员折扣 → floor → 有价商品最低 1 金币
    const listPrice = Number(item.price) || 0
    const discount = userIsVip(m.user) ? Number(item.vip_discount) || 1 : 1
    let paid = Math.floor(listPrice * discount)
    if (listPrice > 0 && paid < 1) paid = 1

    // 5. 余额
    const balance = Number(m.user.coin) || 0
    if (balance < paid) return fail(`金币不足，还差 ${paid - balance} 个金币`)

    // 6. 事务
    const orderId = uuid()
    let delivered = null
    let vipDays = null
    let newBalance = balance

    try {
      newBalance = await db.transaction(async (trx) => {
        // a. 扣库存（条件更新，防超卖；stock=-1 表示不限量，不递减）
        const unlimited = Number(item.stock) <= -1
        const q = trx('shop_items').where({ id: item.id })
        if (!unlimited) q.where('stock', '>', 0)

        const patch = { sold: trx.raw('sold + 1'), updated_at: nowStr() }
        if (!unlimited) patch.stock = trx.raw('stock - 1')

        const affected = await q.update(patch)
        if (!affected) {
          const e = new Error('商品库存不足')
          e.expose = true
          throw e
        }

        // b. 扣金币 + 流水
        const left = await spendCoin(trx, {
          app: s.app,
          userId: m.user.id,
          amount: paid,
          type: 'shop',
          memo: `购买 ${item.name}`,
        })
        if (left === null) {
          const e = new Error('金币不足')
          e.expose = true
          throw e
        }

        // c. 发货
        if (item.kind === 'vip') {
          vipDays = Number(item.deliver_text) || 0
          const next = vipPlus(m.user.vip_expires_at, 'd', vipDays)
          await trx('app_users')
            .where({ id: m.user.id })
            .update({ vip_expires_at: next ? fmt(next) : null, updated_at: nowStr() })
          delivered = `会员 +${vipDays} 天`
        } else {
          delivered = item.deliver_text || ''
        }

        // d. 订单快照
        await trx('shop_orders').insert({
          id: orderId,
          app_id: s.app.id,
          user_id: m.user.id,
          item_id: item.id,
          item_name: item.name,
          item_kind: item.kind,
          list_price: listPrice,
          paid,
          discount,
          delivered,
          vip_days: vipDays,
          created_at: nowStr(),
        })

        return left
      })
    } catch (e) {
      return fail(e.expose ? e.message : '购买失败，请稍后再试')
    }

    // 7. 事务已提交
    const fresh = await db('app_users').where({ id: m.user.id }).first('vip_expires_at')
    return ok('购买成功', {
      type: item.kind,
      coin: newBalance,
      paid,
      content: item.kind === 'text' ? delivered : '',
      days: vipDays,
      order: orderId,
      vip: strBool(userIsVip(fresh)),
      viptime: fresh?.vip_expires_at ? unix(fresh.vip_expires_at) : 0,
    })
  })
}
