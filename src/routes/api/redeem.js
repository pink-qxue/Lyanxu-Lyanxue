import db from '../../db.js'
import { ok, fail } from '../../core/response.js'
import { locateApp, member, checkKey } from '../../core/scope.js'
import { route } from '../../core/route.js'
import { nowStr, unix, fmt, vipPlus, isFuture, asDate } from '../../core/time.js'
import { addCoin } from '../../core/coin.js'
import { oneOf, firstError, requireFields, S } from '../../core/validate.js'

/**
 * §5.3 卡密（3 个）
 */

export default function register(app) {
  /* ---------------- 使用卡密（§5.3.1 必须原子） ---------------- */
  route(app, '/api/dense_api_use', async (p) => {
    // 1. 站长与应用
    const s = await locateApp(p)
    if (!s.ok) return s.res

    // 2. 终端用户
    const m = await member(s.app, p)
    if (!m.ok) return m.res

    const rawCode = S(p.dense) || S(p.code)
    if (!rawCode) return fail('卡密不能为空')

    // 3. 查卡密
    const card = await db('redeem_codes').where({ app_id: s.app.id, code: rawCode }).first()
    if (!card) return fail('卡密不存在')

    // 4. 状态
    if (card.status === 'used') return fail('该卡密已被使用')
    if (card.status === 'revoked') return fail('该卡密已作废')
    if (card.status === 'expired') return fail('该卡密已过期')

    // 5. 过期时间
    if (card.expires_at && !isFuture(card.expires_at)) return fail('该卡密已过期')

    // 6. 【关键】条件更新占位，防并发双花
    const affected = await db('redeem_codes')
      .where({ id: card.id, status: 'unused' })
      .update({ status: 'used', used_by: m.user.id, used_at: nowStr() })
    if (!affected) return fail('该卡密刚刚已被使用，请换一张')

    // 7. 到账（占位成功后失败也回滚不了，所以到账逻辑尽量不抛错）
    try {
      if (card.kind === 'vip') {
        const days = Number(card.amount) || 0
        const next = vipPlus(m.user.vip_expires_at, 'd', days)
        await db('app_users')
          .where({ id: m.user.id })
          .update({ vip_expires_at: next ? fmt(next) : null, updated_at: nowStr() })
        return ok('使用卡密成功', {
          type: 'vip',
          days,
          vip: 'true',
          viptime: next ? unix(next) : 0,
        })
      }

      const balance = await addCoin(db, {
        app: s.app,
        userId: m.user.id,
        delta: Number(card.amount) || 0,
        type: 'redeem',
        memo: `卡密 ${card.code}`,
      })
      return ok('使用卡密成功', { type: 'coin', coin: balance })
    } catch (err) {
      // 到账失败：把卡退回未使用，避免用户白损失
      await db('redeem_codes').where({ id: card.id }).update({ status: 'unused', used_by: null, used_at: null })
      throw err
    }
  })

  /* ---------------- 是否有可用卡密 ---------------- */
  route(app, '/api/dense_api_judge', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const err = oneOf(S(p.type), ['vip', 'coin'], '类型')
    if (err) return err

    const row = await db('redeem_codes')
      .where({ app_id: s.app.id, kind: S(p.type), status: 'unused' })
      .first('id')

    return row ? ok('有可用卡密') : { code: '0', msg: '暂无可用卡密' }
  })

  /* ---------------- 随机取一张卡密 🔑 ---------------- */
  route(app, '/api/dense_api_query', async (p) => {
    const s = await locateApp(p)
    if (!s.ok) return s.res
    const keyErr = checkKey(s.app, p.key)
    if (keyErr) return keyErr
    const err = oneOf(S(p.type), ['vip', 'coin'], '类型')
    if (err) return err

    const rows = await db('redeem_codes')
      .where({ app_id: s.app.id, kind: S(p.type), status: 'unused' })
      .limit(50)
      .select('code')

    if (!rows.length) return fail('暂无可用卡密')
    const pick = rows[Math.floor(Math.random() * rows.length)]
    return ok('获取成功', { name: S(p.type) === 'vip' ? '会员卡密' : '金币卡密', dense: pick.code })
  })
}
