import { fail } from './response.js'

/**
 * 入参校验（Zod + 中文提示）
 * 约定：校验失败直接返回 { code:'-1', msg } 的响应体
 */

export const S = (v) => (v === undefined || v === null ? '' : String(v).trim())

/** 必填字符串 */
export function requireFields(body, fields) {
  for (const [key, label] of fields) {
    if (!S(body[key])) return fail(`${label}不能为空`)
  }
  return null
}

/** 长度校验 */
export function maxLen(value, max, label) {
  if (S(value).length > max) return fail(`${label}不能超过 ${max} 个字符`)
  return null
}

/** 正整数 */
export function positiveInt(value, label) {
  const n = Number(value)
  if (!Number.isInteger(n) || n <= 0) return fail(`${label}必须是正整数`)
  return null
}

/** 非负整数 */
export function nonNegInt(value, label) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < 0) return fail(`${label}必须是非负整数`)
  return null
}

/** enum 校验 */
export function oneOf(value, list, label) {
  if (!list.includes(S(value))) return fail(`${label}取值不合法`)
  return null
}

/** 取第一个非空校验错误 */
export function firstError(...results) {
  return results.find(Boolean) || null
}
