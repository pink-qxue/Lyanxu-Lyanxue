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

/**
 * 轻量迁移：补上后加过的列
 *
 * schema.sql 用的是 CREATE TABLE IF NOT EXISTS，
 * 对已经存在的表不会补字段。所以新增列必须在这里登记一次，
 * 否则老库升级后会报 "no such column"（MySQL 与 SQLite 路径一致）。
 *
 * 这里的写法同时兼容两家：
 *   MySQL  只能用 ADD COLUMN 一次一列 → 逐列 try
 *   SQLite 不支持 ADD CONSTRAINT，只补列
 */
const COLUMN_PATCHES = [
  {
    table: 'api_apps',
    columns: [
      ['platform_status', "VARCHAR(16) NOT NULL DEFAULT 'normal'"],
      ['freeze_reason', "VARCHAR(255) NOT NULL DEFAULT ''"],
    ],
  },
  {
    // 澜枢通行证：老库升级时补列（schema.sql 只对新建库生效）
    table: 'admin',
    columns: [
      ['passport_uid', 'VARCHAR(16) NULL'],
      // 平台管理员标记：1 = 这个站长账号同时是本平台管理员（可进平台后台、管站长社区）
      ['is_platform', 'TINYINT(1) NOT NULL DEFAULT 0'],
    ],
  },
  {
    // 版本更新：移动端更新检测要用的「是否强制更新」
    table: 'releases',
    columns: [['force', 'TINYINT(1) NOT NULL DEFAULT 0']],
  },
  {
    // 卡密归属：app = 发给终端用户（金币/会员），platform = 发给站长（兑换自己的会员）
    table: 'redeem_codes',
    columns: [['scope', "VARCHAR(16) NOT NULL DEFAULT 'app'"]],
  },
]

/**
 * 索引补丁
 *
 * 只补「后加的」唯一索引：SQLite 不支持 ADD CONSTRAINT，MySQL 也没有
 * CREATE INDEX IF NOT EXISTS，所以统一 try/catch，已存在（Duplicate key name）就跳过。
 */
const INDEX_PATCHES = [
  { table: 'admin', name: 'uq_admin_passport_uid', columns: ['passport_uid'], unique: true },
]

async function hasColumn(table, column) {
  try {
    return await db.schema.hasColumn(table, column)
  } catch {
    return false
  }
}

export async function ensureColumns({ log = false } = {}) {
  const added = []
  for (const patch of COLUMN_PATCHES) {
    const exists = await db.schema.hasTable(patch.table)
    if (!exists) continue
    for (const [column, ddl] of patch.columns) {
      if (await hasColumn(patch.table, column)) continue
      try {
        await db.raw(`ALTER TABLE \`${patch.table}\` ADD COLUMN \`${column}\` ${ddl}`)
        added.push(`${patch.table}.${column}`)
        if (log) console.log('  add ', `${patch.table}.${column}`)
      } catch (err) {
        if (log) console.log('  skip', `${patch.table}.${column} → ${err.message}`)
      }
    }
  }
  return added
}

export async function ensureIndexes({ log = false } = {}) {
  const added = []
  for (const patch of INDEX_PATCHES) {
    const exists = await db.schema.hasTable(patch.table)
    if (!exists) continue

    const cols = patch.columns.map((c) => `\`${c}\``).join(', ')
    const kind = patch.unique ? 'UNIQUE INDEX' : 'INDEX'
    const sql = isSqlite
      ? `CREATE ${kind} IF NOT EXISTS \`${patch.name}\` ON \`${patch.table}\` (${cols})`
      : `CREATE ${kind} \`${patch.name}\` ON \`${patch.table}\` (${cols})`

    try {
      await db.raw(sql)
      added.push(patch.name)
      if (log) console.log('  idx ', patch.name)
    } catch (err) {
      // 已存在（MySQL: Duplicate key name）就跳过，不算失败
      if (log) console.log('  skip', `${patch.name} → ${err.message}`)
    }
  }
  return added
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
