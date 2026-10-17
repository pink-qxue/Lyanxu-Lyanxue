import crypto from 'node:crypto'

/** UUID（主键统一 CHAR(36)） */
export const uuid = () => crypto.randomUUID()

/**
 * API 密钥：随机 24 字节 hex（48 位）
 * 原版用 strtotime(time) 当密钥，可被推算 —— 不要学。
 */
export const randomSecret = () => crypto.randomBytes(24).toString('hex')

/** 数字验证码（邮箱验证码 6 位） */
export function randomDigits(n = 6) {
  let out = ''
  for (let i = 0; i < n; i++) out += crypto.randomInt(0, 10)
  return out
}

/** 随机密码（找回密码用，8 位，去掉易混淆字符） */
export function randomPassword(n = 8) {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < n; i++) out += chars[crypto.randomInt(0, chars.length)]
  return out
}

/**
 * 卡密：去掉易混淆字符 0O1IL，4 位一组便于抄写
 * 例：A3F9-K2M7-QW8E
 */
export function randomRedeemCode(groups = 3, size = 4) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const parts = []
  for (let g = 0; g < groups; g++) {
    let s = ''
    for (let i = 0; i < size; i++) s += chars[crypto.randomInt(0, chars.length)]
    parts.push(s)
  }
  return parts.join('-')
}

/** appid：小写字母数字，8 位 */
export function randomAppId(n = 8) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let out = ''
  for (let i = 0; i < n; i++) out += chars[crypto.randomInt(0, chars.length)]
  return out
}
