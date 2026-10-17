/**
 * 统一响应格式（§3.3）
 *
 * code 必须是字符串：'1' 成功 / '-1' 失败 / '0' 功能关闭 / '-2' 封禁
 * 绝不能用 { ok, data } 信封 —— 原 App 只认 code。
 */

export const ok = (msg = '成功', extra = {}) => ({ code: '1', msg, ...extra })

export const fail = (msg = '操作失败', extra = {}) => ({ code: '-1', msg, ...extra })

/** 功能被关闭（不是出错，客户端据此展示不同提示） */
export const closed = (msg = '该功能已关闭') => ({ code: '0', msg })

/** 账号封禁 */
export const banned = (msg = '账号已被封禁', bantime = 0) => ({ code: '-2', msg, bantime })

/** 布尔值按原版用字符串 */
export const strBool = (v) => (v ? 'true' : 'false')

export const exists = (v) => !(v === undefined || v === null || String(v).trim() === '')
