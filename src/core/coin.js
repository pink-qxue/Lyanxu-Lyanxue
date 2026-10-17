import { nowStr } from './time.js'
import { uuid } from './ids.js'

/**
 * 金币变动（§7.5 并发安全）
 *
 * 一律用 `SET coin = coin + ?` 的原子写法，**绝不**「先 select 再 update」。
 * 同时写流水，保证可对账。
 */

/** 增加金币（可为负，不做余额校验） */
export async function addCoin(conn, { app, userId, delta, type, memo = '' }) {
  const amt = Math.trunc(Number(delta) || 0)
  if (!amt) {
    const row = await conn('app_users').where({ id: userId }).first('coin')
    return row ? Number(row.coin) : 0
  }
  await conn('app_users')
    .where({ id: userId })
    .update({ coin: conn.raw('coin + ?', [amt]), updated_at: nowStr() })

  const row = await conn('app_users').where({ id: userId }).first('coin')
  const balance = row ? Number(row.coin) : 0

  await conn('app_coins').insert({
    id: uuid(),
    app_id: app.id,
    user_id: userId,
    delta: amt,
    balance,
    type,
    memo: String(memo).slice(0, 255),
    created_at: nowStr(),
  })
  return balance
}

/**
 * 扣金币（余额不足返回 null，不做任何变动）
 * 条件更新 + 影响行数判断
 */
export async function spendCoin(conn, { app, userId, amount, type, memo = '' }) {
  const amt = Math.trunc(Number(amount) || 0)
  if (amt <= 0) return null

  const affected = await conn('app_users')
    .where({ id: userId })
    .where('coin', '>=', amt)
    .update({ coin: conn.raw('coin - ?', [amt]), updated_at: nowStr() })

  if (!affected) return null

  const row = await conn('app_users').where({ id: userId }).first('coin')
  const balance = row ? Number(row.coin) : 0

  await conn('app_coins').insert({
    id: uuid(),
    app_id: app.id,
    user_id: userId,
    delta: -amt,
    balance,
    type,
    memo: String(memo).slice(0, 255),
    created_at: nowStr(),
  })
  return balance
}

export async function coinBalance(userId, conn = null) {
  const q = conn || (await import('../db.js')).default
  const row = await q('app_users').where({ id: userId }).first('coin')
  return row ? Number(row.coin) : 0
}
