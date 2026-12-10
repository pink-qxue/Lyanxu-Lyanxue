import cron from 'node-cron'
import { buildApp } from './app.js'
import config from './config.js'
import db, { ensureSchema, ensureColumns, ensureIndexes, ping, isSqlite } from './db.js'
import { nowStr } from './core/time.js'
import { ensurePlatformAdmin, ensureBossPlatformAdmin, ensureSquareBoards } from './scripts/platform-init.js'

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
    // 老库升级：schema.sql 建表用 IF NOT EXISTS，新增列必须显式补
    await ensureColumns()
    await ensureIndexes()
    await ping()
    app.log.info(`数据库就绪（${isSqlite ? 'sqlite' : 'mysql'}）`)
    // 平台最终管理员与站长社区默认板块（已存在则跳过）
    await ensurePlatformAdmin({ quiet: true })
    await ensureBossPlatformAdmin({ quiet: true })
    await ensureSquareBoards({ quiet: true })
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
