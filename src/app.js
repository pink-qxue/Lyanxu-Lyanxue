import fs from 'node:fs'
import path from 'node:path'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import config, { ROOT } from './config.js'
import { installNotFound, REQUEST_PREFIX } from './core/route.js'
import registerApiRoutes from './routes/api/index.js'
import registerAdminRoutes from './routes/admin/index.js'
import registerPlatformRoutes from './routes/platform/index.js'

export async function buildApp() {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL || 'info' },
    bodyLimit: 8 * 1024 * 1024,
    trustProxy: true,
  })

  /* ---------------------------------------------------------------- *
   * §3.2 表单解析器 —— 必须注册在根实例上
   * 原 App 用 application/x-www-form-urlencoded（等价 PHP 的 $_REQUEST）
   * Fastify 默认只认 JSON，不注册就 415
   * ---------------------------------------------------------------- */
  app.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_req, body, done) => {
      const parsed = {}
      try {
        for (const [k, v] of new URLSearchParams(body || '')) parsed[k] = v
      } catch (err) {
        return done(err)
      }
      done(null, parsed)
    },
  )

  // 少数客户端会发 text/plain 包一层表单，也一并兼容
  app.addContentTypeParser('text/plain', { parseAs: 'string' }, (_req, body, done) => {
    const text = body || ''
    if (!text.includes('=')) return done(null, {})
    const parsed = {}
    for (const [k, v] of new URLSearchParams(text)) parsed[k] = v
    done(null, parsed)
  })

  // 空 body（很多接口只用 GET 传参）
  app.addContentTypeParser('application/x-www-form-urlencoded; charset=UTF-8', { parseAs: 'string' }, (_req, body, done) => {
    const parsed = {}
    for (const [k, v] of new URLSearchParams(body || '')) parsed[k] = v
    done(null, parsed)
  })

  await app.register(cors, { origin: true, credentials: true })
  await app.register(multipart, { limits: { fileSize: 20 * 1024 * 1024 } })

  /* ---------------------------------------------------------------- *
   * 路由
   * ---------------------------------------------------------------- */
  app.get('/healthz', async () => ({ ok: true, db: config.db.client, ts: Math.floor(Date.now() / 1000) }))

  await registerApiRoutes(app)
  await registerAdminRoutes(app)
  await registerPlatformRoutes(app)

  /* ---------------------------------------------------------------- *
   * 上传目录（源码包等）
   * ---------------------------------------------------------------- */
  const uploadDir = path.join(ROOT, 'uploads')
  fs.mkdirSync(uploadDir, { recursive: true })
  await app.register(fastifyStatic, { root: uploadDir, prefix: '/uploads/', decorateReply: false })

  /* ---------------------------------------------------------------- *
   * 管理端静态页面（vite build 产物）
   * ---------------------------------------------------------------- */
  const webDist = path.join(ROOT, 'web', 'dist')
  if (fs.existsSync(webDist)) {
    await app.register(fastifyStatic, { root: webDist, prefix: '/' })
    app.setNotFoundHandler((request, reply) => {
      if (REQUEST_PREFIX.some((p) => request.url.startsWith(p))) {
        return reply.type('application/json; charset=utf-8').send({ code: '-1', msg: '接口不存在' })
      }
      if (request.method === 'GET' && !path.extname(request.url)) {
        return reply.type('text/html; charset=utf-8').send(fs.readFileSync(path.join(webDist, 'index.html')))
      }
      return reply.code(404).type('text/plain; charset=utf-8').send('Not Found')
    })
  } else {
    installNotFound(app)
  }

  return app
}

export default buildApp
