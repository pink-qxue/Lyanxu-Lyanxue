/**
 * 移动端新增功能联调：平台后台 + 站长社区（双身份）
 *
 * 只验证移动端会用到的那批接口，覆盖：
 *   平台登录 → 概览 → 站长列表/详情 → 应用列表 → 用户列表 → 日志 → 平台账号
 *   社区：平台侧发帖/回复/标记/板块，站长侧读帖/回复/点赞
 * 结束后清理测试数据。
 *
 * 用法：node scripts/mobile-platform-test.mjs [base]
 */
const BASE = process.argv[2] || 'http://127.0.0.1:3210'

let pass = 0
let fail = 0
const fails = []

function ok(name, cond, extra = '') {
  if (cond) {
    pass++
    console.log('  ✓', name)
  } else {
    fail++
    fails.push(name + (extra ? ' — ' + extra : ''))
    console.log('  ✗', name, extra)
  }
}

async function api(path, body = {}, token) {
  const h = { 'content-type': 'application/x-www-form-urlencoded' }
  if (token) h.authorization = 'Bearer ' + token
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers: h,
    body: new URLSearchParams(
      Object.entries(body)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)]),
    ).toString(),
  })
  const text = await r.text()
  try {
    return JSON.parse(text)
  } catch (e) {
    return { code: '-1', msg: 'non-json: ' + text.slice(0, 80) }
  }
}

const P = { username: 'platform', password: 'platform123' }
const B = { username: 'admin', password: 'admin123' }

async function main() {
  console.log('\n== 平台身份 ==')
  const pl = await api('/platform/api/login', P)
  ok('平台账号登录', pl.code === '1' && !!pl.token, pl.msg)
  const pt = pl.token

  ok('scope 为 owner/support', ['owner', 'support'].includes(pl.admin?.role), pl.admin?.role)

  const me = await api('/platform/api/me', {}, pt)
  ok('平台 me', me.code === '1' && me.admin?.username === 'platform', me.msg)

  // 平台令牌不能调站长接口
  const cross = await api('/admin/api/me', {}, pt)
  ok('平台令牌被站长接口拒绝', cross.code !== '1', cross.msg)

  const ov = await api('/platform/api/overview', {}, pt)
  ok('平台概览', ov.code === '1' && !!ov.stats, ov.msg)
  ok('概览含 14 天趋势', Array.isArray(ov.trend?.days) && ov.trend.days.length === 14)
  ok('概览含站长排行', Array.isArray(ov.top_boss))
  ok('概览含最新应用', Array.isArray(ov.latest_apps))

  const bl = await api('/platform/api/boss_list', { page: 1, size: 20 }, pt)
  ok('站长列表', bl.code === '1' && Array.isArray(bl.list), bl.msg)
  const one = bl.list?.[0]
  ok('站长列表含 app 数', one && one.apps !== undefined)

  if (one) {
    const bd = await api('/platform/api/boss_details', { id: one.id }, pt)
    ok('站长详情', bd.code === '1' && !!bd.stats, bd.msg)
    ok('站长详情含应用数组', Array.isArray(bd.apps))
  }

  const al = await api('/platform/api/app_list', { page: 1, size: 20 }, pt)
  ok('全站应用列表', al.code === '1' && Array.isArray(al.list), al.msg)

  const ul = await api('/platform/api/user_list', { page: 1, size: 20 }, pt)
  ok('全平台终端用户', ul.code === '1' && Array.isArray(ul.list), ul.msg)

  const lg = await api('/platform/api/log_list', { page: 1, size: 20 }, pt)
  ok('操作日志', lg.code === '1' && Array.isArray(lg.list), lg.msg)

  const ad = await api('/platform/api/admins_list', {}, pt)
  ok('平台账号列表', ad.code === '1' && Array.isArray(ad.list), ad.msg)

  console.log('\n== 社区（平台身份） ==')
  const boards = await api('/platform/api/square_boards', {}, pt)
  ok('板块列表', boards.code === '1' && Array.isArray(boards.list), boards.msg)

  const tag = Date.now().toString(36)
  const cr = await api('/platform/api/square_create', {
    title: '[联调] 移动端发帖 ' + tag,
    content: '这是移动端联调脚本创建的测试帖，稍后删除。',
  }, pt)
  ok('平台发帖', cr.code === '1' && !!cr.id, cr.msg)
  const pid = cr.id

  if (pid) {
    const det = await api('/platform/api/square_post', { id: pid }, pt)
    ok('帖子详情', det.code === '1' && !!det.post, det.msg)
    ok('详情回传 staff 标记', det.me?.staff === true, String(det.me?.staff))

    const rp = await api('/platform/api/square_reply', { post_id: pid, content: '平台侧回复测试' }, pt)
    ok('平台回复', rp.code === '1', rp.msg)

    const lk = await api('/platform/api/square_like', { id: pid, type: 'post' }, pt)
    ok('点赞', lk.code === '1' || /已取消/.test(lk.msg || ''), lk.msg)

    // 平台专属：置顶
    const fl = await api('/platform/api/square_flag', { id: pid, pinned: 1 }, pt)
    ok('置顶标记', fl.code === '1', fl.msg)

    const det2 = await api('/platform/api/square_post', { id: pid }, pt)
    ok('置顶已生效', det2.post?.pinned === 'true', det2.post?.pinned)
  }

  console.log('\n== 社区（站长身份，复用同组接口） ==')
  const blog = await api('/admin/api/login', B)
  ok('站长登录', blog.code === '1' && !!blog.token, blog.msg)
  const bt = blog.token

  const bboards = await api('/admin/api/square_boards', {}, bt)
  ok('站长可读板块', bboards.code === '1' && Array.isArray(bboards.list), bboards.msg)

  const bposts = await api('/admin/api/square_posts', { sort: 'new', page: 1, size: 10 }, bt)
  ok('站长可读帖子流', bposts.code === '1' && Array.isArray(bposts.list), bposts.msg)

  if (pid) {
    const rp2 = await api('/admin/api/square_reply', { post_id: pid, content: '站长侧回复测试' }, bt)
    ok('站长可回复', rp2.code === '1', rp2.msg)

    const lk2 = await api('/admin/api/square_like', { id: pid, type: 'post' }, bt)
    ok('站长可点赞', lk2.code === '1' || /已取消/.test(lk2.msg || ''), lk2.msg)

    // 站长不能做平台标记
    const fl2 = await api('/admin/api/square_flag', { id: pid, pinned: 0 }, bt)
    ok('站长被拒置顶（接口未挂 admin 前缀）', fl2.code !== '1', fl2.msg)

    // 清理
    const del = await api('/platform/api/square_delete', { id: pid }, pt)
    ok('平台删除测试帖', del.code === '1', del.msg)
  }

  console.log('\n== 令牌隔离 ==')
  const bad = await api('/platform/api/overview', {}, bt)
  ok('站长令牌被平台接口拒绝', bad.code !== '1', bad.msg)

  const noTok = await api('/platform/api/overview', {})
  ok('匿名被平台接口拒绝', noTok.code !== '1', noTok.msg)

  console.log(`\n结果：${pass} 通过 / ${fail} 失败`)
  if (fail) {
    console.log('失败项：')
    fails.forEach((f) => console.log('  -', f))
    process.exit(1)
  }
}

main().catch((e) => {
  console.error('联调脚本异常：', e)
  process.exit(1)
})
