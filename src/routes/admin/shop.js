import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { route } from '../../core/route.js'
import { nowStr, unix } from '../../core/time.js'
import { uuid } from '../../core/ids.js'
import { requireApp } from './guard.js'
import { requireFields, nonNegInt, oneOf, firstError, S } from '../../core/validate.js'

/**
 * §6.2 商品管理
 */

const view = (r) => ({
  id: r.id,
  name: r.name,
  type: r.kind,
  coin: Number(r.price) || 0,
  stock: Number(r.stock),
  sold: Number(r.sold) || 0,
  fracture: Number(r.vip_discount) || 1,
  deliver: r.deliver_text || '',
  tips: r.kind === 'vip' ? String(r.deliver_text || '') : '',
  introduce: r.intro || '',
  image: r.image || '',
  status: r.status,
  created: unix(r.created_at),
})

function readBody(p) {
  const patch = {}
  if (p.name !== undefined) patch.name = S(p.name).slice(0, 120)
  if (p.type !== undefined || p.kind !== undefined) patch.kind = S(p.type ?? p.kind) === 'vip' ? 'vip' : 'text'
  if (p.coin !== undefined || p.price !== undefined) patch.price = Math.max(0, Math.trunc(Number(p.coin ?? p.price) || 0))
  if (p.stock !== undefined) patch.stock = Math.trunc(Number(p.stock))
  if (p.fracture !== undefined || p.vip_discount !== undefined) {
    const d = Number(p.fracture ?? p.vip_discount)
    patch.vip_discount = Number.isFinite(d) ? Math.min(1, Math.max(0, d)) : 1
  }
  if (p.deliver !== undefined || p.deliver_text !== undefined) patch.deliver_text = S(p.deliver ?? p.deliver_text)
  if (p.introduce !== undefined || p.intro !== undefined) patch.intro = S(p.introduce ?? p.intro)
  if (p.image !== undefined) patch.image = S(p.image).slice(0, 512)
  if (p.status !== undefined) patch.status = S(p.status) === 'off_sale' ? 'off_sale' : 'on_sale'
  return patch
}

export default function register(app) {
  /* 商品列表（含下架） */
  route(app, '/admin/api/shop_obtain_list', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const rows = await db('shop_items').where({ app_id: s.app.id }).orderBy('created_at', 'desc')
    return ok('获取成功', { list: rows.map(view) })
  })

  /* 发布商品 */
  route(app, '/admin/api/shop_api_establish', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = firstError(requireFields(p, [['name', '商品名称']]), nonNegInt(p.coin ?? p.price ?? 0, '价格'))
    if (err) return err

    const patch = readBody(p)
    const id = uuid()
    await db('shop_items').insert({
      id,
      app_id: s.app.id,
      name: patch.name || S(p.name),
      kind: patch.kind || 'text',
      price: patch.price ?? 0,
      stock: patch.stock ?? 0,
      sold: 0,
      vip_discount: patch.vip_discount ?? 1,
      deliver_text: patch.deliver_text ?? '',
      intro: patch.intro ?? '',
      image: patch.image ?? '',
      status: patch.status === 'off_sale' ? 'off_sale' : 'on_sale',
      created_at: nowStr(),
      updated_at: nowStr(),
    })
    return ok('发布成功', { id })
  })

  /* 商品详情（编辑页用，避免为一条记录拉全量列表） */
  route(app, '/admin/api/shop_obtain_details', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '商品ID']])
    if (err) return err
    const row = await db('shop_items').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!row) return fail('商品不存在')
    return ok('获取成功', { item: view(row) })
  })

  /* 修改商品 */
  route(app, '/admin/api/shop_api_modify', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '商品ID']])
    if (err) return err

    const item = await db('shop_items').where({ id: S(p.id), app_id: s.app.id }).first()
    if (!item) return fail('商品不存在')

    const patch = readBody(p)
    patch.updated_at = nowStr()
    await db('shop_items').where({ id: item.id }).update(patch)
    return ok('修改成功')
  })

  /* 删除商品 */
  route(app, '/admin/api/shop_api_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const err = requireFields(p, [['id', '商品ID']])
    if (err) return err
    const n = await db('shop_items').where({ id: S(p.id), app_id: s.app.id }).del()
    return n ? ok('删除成功') : fail('商品不存在')
  })

  /* 清空商品 */
  route(app, '/admin/api/shop_whole_delete', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    await db('shop_items').where({ app_id: s.app.id }).del()
    return ok('已清空')
  })

  /* 订单 */
  route(app, '/admin/api/shop_order_list', async (p, request) => {
    const s = await requireApp(request, p)
    if (!s.ok) return s.res
    const limit = Math.min(200, Math.max(1, Number(p.limit) || 50))
    const rows = await db('shop_orders').where({ app_id: s.app.id }).orderBy('created_at', 'desc').limit(limit)
    const users = await db('app_users').where({ app_id: s.app.id }).select('id', 'username')
    const nameOf = Object.fromEntries(users.map((u) => [u.id, u.username]))
    return ok('获取成功', {
      list: rows.map((o) => ({
        id: o.id,
        user: nameOf[o.user_id] || '-',
        name: o.item_name,
        type: o.item_kind,
        list_price: o.list_price,
        paid: o.paid,
        discount: Number(o.discount) || 1,
        delivered: o.delivered || '',
        time: unix(o.created_at),
      })),
    })
  })
}
