import fs from 'node:fs'
import path from 'node:path'
import { ensureSchema, ensureColumns, ensureIndexes, closeDb, isSqlite } from '../db.js'
import config from '../config.js'

async function main() {
  if (isSqlite) {
    fs.mkdirSync(path.dirname(config.db.sqliteFile), { recursive: true })
  }
  console.log(`数据库：${isSqlite ? `sqlite → ${config.db.sqliteFile}` : `mysql → ${config.db.mysql.host}/${config.db.mysql.database}`}`)
  const n = await ensureSchema({ log: true })
  await ensureColumns({ log: true })
  await ensureIndexes({ log: true })
  console.log(`\n完成：schema.sql 共 ${n} 条语句，15 张表已就绪`)
  await closeDb()
}

main().catch(async (err) => {
  console.error('初始化失败：', err.message)
  await closeDb().catch(() => {})
  process.exit(1)
})
