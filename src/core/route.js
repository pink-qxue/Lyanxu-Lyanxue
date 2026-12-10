import { fail } from './response.js'

/**
 * 路由工具
 *
 * 统一 Node 风格：每个接口只注册一条干净路径（/api/xxx）。
 * GET 与 POST 都接受，参数从 query + body 合并。
 */

/** 合并 query 与 body，body 优先；数组取第一个值 */
export function input(request) {
  const out = {}
  const q = request.query && typeof request.query === 'object' ? request.query : {}
  for (const [k, v] of Object.entries(q)) out[k] = Array.isArray(v) ? v[0] : v
  const b = request.body && typeof request.body === 'object' ? request.body : {}
  for (const [k, v] of Object.entries(b)) out[k] = Array.isArray(v) ? v[0] : v
  return out
}

/** 统一异常兜底：任何异常都返回 code:'-1'，HTTP 状态保持 200 */
export function wrap(fn) {
  return async (request, reply) => {
    let out
    try {
      out = await fn(input(request), request, reply)
    } catch (err) {
      request.log.error({ err }, 'handler error')
      out = fail(err?.expose ? err.message : '服务器繁忙，请稍后再试')
    }
    if (out === undefined || out === null) return reply
    // 支付回调这类接口必须原样返回纯文本（易支付只认 "success"）
    if (typeof out === 'string') return reply.type('text/plain; charset=utf-8').send(out)
    return reply.type('application/json; charset=utf-8').send(out)
  }
}

/** 注册单个干净路径，GET/POST 都收 */
export function route(app, path, handler, methods = ['GET', 'POST']) {
  app.route({ method: methods, url: path, handler: wrap(handler) })
}

/** 这些前缀下的未知路径返回 JSON，避免客户端拿到 HTML */
export const REQUEST_PREFIX = ['/api', '/admin/api', '/platform/api']

/** 404 兜底：未知接口也返回 code:'-1'，避免客户端收到 HTML */
export function installNotFound(app) {
  app.setNotFoundHandler((request, reply) => {
    if (REQUEST_PREFIX.some((p) => request.url.startsWith(p))) {
      return reply.type('application/json; charset=utf-8').send(fail('接口不存在'))
    }
    return reply.code(404).type('text/plain; charset=utf-8').send('Not Found')
  })
}
