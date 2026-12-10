import bcrypt from 'bcryptjs'
import db, { ensureSchema, closeDb } from '../db.js'
import { nowStr } from '../core/time.js'
import { uuid } from '../core/ids.js'

/**
 * 平台最终管理员初始化
 *
 * 账号取环境变量（宝塔里配）：
 *   PLATFORM_USER      默认 platform
 *   PLATFORM_PASSWORD  默认 platform123（上线务必改）
 *   PLATFORM_NICKNAME  默认 平台运营
 *
 * 已存在同名账号则不覆盖密码，只补角色。
 */

const USERNAME = process.env.PLATFORM_USER || 'platform'
const PASSWORD = process.env.PLATFORM_PASSWORD || 'platform123'
const NICKNAME = process.env.PLATFORM_NICKNAME || '平台运营'

export async function ensurePlatformAdmin({ quiet = false } = {}) {
  const existed = await db('platform_admins').where({ username: USERNAME }).first()
  if (existed) {
    if (!quiet) console.log(`平台管理员 ${USERNAME} 已存在，跳过`)
    return existed
  }
  const id = uuid()
  await db('platform_admins').insert({
    id,
    username: USERNAME,
    password_hash: bcrypt.hashSync(PASSWORD, 10),
    nickname: NICKNAME,
    email: '',
    role: 'owner',
    status: 'active',
    created_at: nowStr(),
    updated_at: nowStr(),
  })
  if (!quiet) console.log(`已创建平台管理员 ${USERNAME} / ${PASSWORD}`)
  return db('platform_admins').where({ id }).first()
}

/**
 * 把指定的站长账号提升为「平台管理员」
 *
 * 账号取环境变量 PLATFORM_BOSS_ADMIN（默认 admin）。设为空字符串可关闭。
 * 这样 admin 既是自己的站长账号，也能进平台后台改权限、管站长社区；
 * 密码仍只有一份（admin 表），不用记两套。
 */
export async function ensureBossPlatformAdmin({ quiet = false } = {}) {
  const name = process.env.PLATFORM_BOSS_ADMIN ?? 'admin'
  if (!name) return null
  const boss = await db('admin').where({ username: name }).first()
  if (!boss) return null
  if (Number(boss.is_platform)) return boss
  await db('admin').where({ id: boss.id }).update({ is_platform: 1, updated_at: nowStr() })
  if (!quiet) console.log(`已授予站长 ${name} 平台管理员权限`)
  return { ...boss, is_platform: 1 }
}

/** 站长社区默认板块（空库时自动建） */
export async function ensureSquareBoards({ quiet = false } = {}) {
  const n = await db('boss_boards').count({ n: '*' }).first()
  if (Number(n?.n) > 0) return
  const boards = [
    { name: '综合讨论', intro: '站长之间随便聊，产品、运营、踩坑都可以', icon: '💬', sort: 10 },
    { name: '技术互助', intro: '接口对接、部署、报错排查', icon: '🛠️', sort: 20 },
    { name: '产品与增长', intro: '怎么拉新、怎么留存、怎么定价', icon: '📈', sort: 30 },
    { name: '平台公告', intro: '平台规则、版本更新、政策通知', icon: '📢', sort: 5 },
  ]
  await db('boss_boards').insert(
    boards.map((b) => ({ id: uuid(), name: b.name, intro: b.intro, icon: b.icon, sort: b.sort, status: 'open', created_at: nowStr() })),
  )
  if (!quiet) console.log(`已创建 ${boards.length} 个站长社区板块`)
}

async function main() {
  await ensureSchema()
  await ensurePlatformAdmin()
  await ensureSquareBoards()
  await closeDb()
}

const invoked = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))

if (invoked) {
  main().catch(async (err) => {
    console.error(err)
    await closeDb().catch(() => {})
    process.exit(1)
  })
}

export default main
