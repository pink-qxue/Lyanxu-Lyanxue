import cron from 'node-cron'
import { buildApp } from './app.js'
import config from './config.js'
import db, { ensureSchema, ping, isSqlite } from './db.js'
import { nowStr } from './core/time.js'

async function cleanup() {
  try {
    // 过期验证码
    await db('verify_codes').where('expires_at', '<', nowStr()).whereNull('used_at').del()
    // 过期卡密标记（只标记，不删，便于站长对账）
    await db('redeem_codes')
      .where({ status: 'unused' })
      .whereNotNull('expires_at')
      .where('expires_at', '<', nowStr())
      .update({ status: 'expired' })
  } catch (err) {
    console.error('[cron] cleanup failed', err.message)
  }
}

async function main() {
  const app = await buildApp()
  try {
    await ensureSchema()
    await ping()
    app.log.info(`数据库就绪（${isSqlite ? 'sqlite' : 'mysql'}）`)
  } catch (err) {
    app.log.error(`数据库初始化失败：${err.message}`)
    if (!isSqlite) {
      app.log.error('请检查 MYSQL_* 环境变量，或先执行 npm run initdb')
      process.exit(1)
    }
  }

  // 每小时清理
  cron.schedule('17 * * * *', cleanup)

  await app.listen({ port: config.port, host: config.host })
  app.log.info(`澜枢 · 涟雪云 Node 版已启动 → http://127.0.0.1:${config.port}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
