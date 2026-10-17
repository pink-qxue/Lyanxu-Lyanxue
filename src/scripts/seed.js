import bcrypt from 'bcryptjs'
import db, { ensureSchema, closeDb } from '../db.js'
import { nowStr, fmt, unix } from '../core/time.js'
import { uuid, randomSecret, randomRedeemCode } from '../core/ids.js'

/**
 * 演示数据：站长 / 应用 / 商品 / 卡密 / 公告 / 版本 / 文档
 * 账号：admin  密码：admin123
 * App 端：appid=demo0001  backstage=admin
 */

const APPID = 'demo0001'

async function main() {
  await ensureSchema()

  let boss = await db('admin').where({ username: 'admin' }).first()
  if (!boss) {
    const id = uuid()
    await db('admin').insert({
      id,
      username: 'admin',
      password_hash: bcrypt.hashSync('admin123', 10),
      email: 'admin@example.com',
      qq: '10001',
      vip_expires_at: fmt(new Date(Date.now() + 365 * 86400000)),
      status: 'active',
      created_at: nowStr(),
      updated_at: nowStr(),
    })
    boss = await db('admin').where({ id }).first()
    console.log('已创建站长 admin / admin123')
  }

  let app = await db('api_apps').where({ appid: APPID }).first()
  if (!app) {
    const id = uuid()
    await db('api_apps').insert({
      id,
      admin_id: boss.id,
      appid: APPID,
      secret: randomSecret(),
      name: '演示应用',
      register_bonus: 100,
      sign_bonus: 10,
      created_at: nowStr(),
      updated_at: nowStr(),
    })
    app = await db('api_apps').where({ id }).first()
    console.log(`已创建应用 appid=${APPID}`)
  }

  if (!(await db('notices').where({ app_id: app.id }).first())) {
    await db('notices').insert({
      id: uuid(),
      app_id: app.id,
      content: '欢迎使用演示应用：签到得金币，金币可在商城兑换会员。',
      created_at: nowStr(),
    })
  }

  if (!(await db('releases').where({ app_id: app.id }).first())) {
    await db('releases').insert({
      id: uuid(),
      app_id: app.id,
      edition: '1.0.0',
      link: 'https://example.com/app.apk',
      content: '首个版本',
      is_latest: 1,
      created_at: nowStr(),
    })
  }

  if (!(await db('shop_items').where({ app_id: app.id }).first())) {
    await db('shop_items').insert([
      {
        id: uuid(),
        app_id: app.id,
        name: '会员 7 天',
        kind: 'vip',
        price: 500,
        stock: -1,
        sold: 0,
        vip_discount: 0.8,
        deliver_text: '7',
        intro: '购买后立即获得 7 天会员，会员购买其他商品享 8 折',
        image: '',
        status: 'on_sale',
        created_at: nowStr(),
        updated_at: nowStr(),
      },
      {
        id: uuid(),
        app_id: app.id,
        name: '解锁码（1 金币商品示例）',
        kind: 'text',
        price: 1,
        stock: 10,
        sold: 0,
        vip_discount: 0.9,
        deliver_text: '这是购买后返回的交付内容：KEY-DEMO-0001',
        intro: '用来验证「1 金币打 9 折不能变成 0 元」',
        image: '',
        status: 'on_sale',
        created_at: nowStr(),
        updated_at: nowStr(),
      },
    ])
    console.log('已创建 2 个商品')
  }

  if (!(await db('redeem_codes').where({ app_id: app.id }).first())) {
    const rows = []
    for (let i = 0; i < 3; i++) {
      rows.push({
        id: uuid(),
        app_id: app.id,
        code: randomRedeemCode(),
        batch_no: 'DEMO',
        kind: 'coin',
        amount: 500,
        status: 'unused',
        note: '演示金币卡',
        created_at: nowStr(),
      })
    }
    for (let i = 0; i < 2; i++) {
      rows.push({
        id: uuid(),
        app_id: app.id,
        code: randomRedeemCode(),
        batch_no: 'DEMO',
        kind: 'vip',
        amount: 30,
        status: 'unused',
        note: '演示会员卡（30 天）',
        created_at: nowStr(),
      })
    }
    await db('redeem_codes').insert(rows)
    console.log('已创建 5 张卡密：')
    rows.forEach((r) => console.log(`   ${r.kind.padEnd(4)} ${r.amount.toString().padStart(4)} → ${r.code}`))
  }

  if (!(await db('documents').where({ app_id: app.id }).first())) {
    await db('documents').insert({
      id: uuid(),
      app_id: app.id,
      title: '使用说明',
      content: '这是一篇演示文档，App 的文档页会读取它。',
      created_at: nowStr(),
      updated_at: nowStr(),
    })
  }

  const secret = (await db('api_apps').where({ id: app.id }).first()).secret
  console.log('\n===== 演示凭据 =====')
  console.log(`appid     ${APPID}`)
  console.log(`key       ${secret}`)
  console.log(`站长      admin / admin123`)
  console.log(`会员到期  ${unix(boss.vip_expires_at)}`)
  console.log('====================')

  await closeDb()
}

main().catch(async (err) => {
  console.error(err)
  await closeDb().catch(() => {})
  process.exit(1)
})
