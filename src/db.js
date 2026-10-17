import fs from 'node:fs'
import path from 'node:path'
import knex from 'knex'
import config, { ROOT } from './config.js'

export const isSqlite = config.db.client !== 'mysql'

/* ------------------------------------------------------------------ *
 * 连接
 * ------------------------------------------------------------------ */
export const db = isSqlite
  ? knex({
      client: 'better-sqlite3',
      connection: { filename: config.db.sqliteFile },
      useNullAsDefault: true,
      pool: {
        afterCreate(conn, done) {
          try {
            conn.pragma('foreign_keys = ON')
          } catch {
            /* ignore */
          }
          done(null, conn)
        },
      },
    })
  : knex({
      client: 'mysql2',
      connection: {
        ...config.db.mysql,
        charset: 'utf8mb4',
        timezone: '+08:00',
        // 统一返回 'YYYY-MM-DD HH:mm:ss' 字符串，和 SQLite 行为保持一致
        dateStrings: true,
        supportBigNumbers: true,
      },
      pool: { min: 0, max: 10 },
    })

/* ------------------------------------------------------------------ *
 * schema.sql 载入
 *
 * schema.sql 是权威结构（MySQL 语法）。SQLite 只做少量语法降级：
 *   - 去掉 SET NAMES / SET time_zone
 *   - 去掉 COMMENT、ENGINE=InnoDB
 *   - UNIQUE KEY `x` (..) -> UNIQUE (..)
 *   - 去掉二级索引 KEY `x` (..)
 * ------------------------------------------------------------------ */
export function splitStatements(sql) {
  return sql
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n')
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function toSqliteDdl(stmt) {
  let s = stmt
  s = s.replace(/ENGINE\s*=\s*InnoDB[^;]*$/i, '')
  s = s.replace(/\bCOMMENT\s*=\s*'[^']*'/gi, '')
  s = s.replace(/\bCOMMENT\s+'[^']*'/gi, '')
  s = s.replace(/\bUNIQUE\s+KEY\s+`[^`]+`\s*\(/gi, 'UNIQUE (')
  s = s.replace(/,\s*KEY\s+`[^`]+`\s*\([^()]*\)/gi, '')
  s = s.replace(/,\s*CONSTRAINT\s+`?\w+`?\s+FOREIGN\s+KEY/i, ', FOREIGN KEY')
  return s.replace(/\s{2,}/g, ' ').trim()
}

export async function ensureSchema({ log = false } = {}) {
  const file = path.join(ROOT, 'schema.sql')
  if (!fs.existsSync(file)) throw new Error(`找不到 schema.sql：${file}`)
  const raw = fs.readFileSync(file, 'utf8')
  const statements = splitStatements(raw)

  for (const stmt of statements) {
    if (/^SET\s/i.test(stmt)) continue
    if (!/^CREATE\s/i.test(stmt)) continue
    const ddl = isSqlite ? toSqliteDdl(stmt) : stmt
    try {
      await db.raw(ddl)
      if (log) console.log('  ok  ', (ddl.match(/CREATE TABLE IF NOT EXISTS `?(\w+)`?/i) || [])[1] || '')
    } catch (err) {
      throw new Error(`建表失败：${err.message}\n${ddl.slice(0, 200)}`)
    }
  }
  return statements.length
}

export async function ping() {
  await db.raw(isSqlite ? 'select 1' : 'select 1')
  return true
}

export async function closeDb() {
  await db.destroy()
}

export default db
