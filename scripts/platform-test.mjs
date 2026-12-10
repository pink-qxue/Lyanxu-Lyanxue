/**
 * 平台后台 + 站长社区 端到端测试
 *
 * 覆盖：
 *   1. 平台登录 / 身份隔离（站长令牌进不了平台，平台令牌进不了站长）
 *   2. 总览 / 站长列表 / 详情 / 启停 / 改密 / 会员 / 建号
 *   3. 站点冻结 → 终端接口被拒 → 解冻恢复
 *   4. 应用改名 / 迁移 / 删除
 *   5. 终端用户列表 / 封禁
 *   6. 站长社区（平台身份发帖、站长身份回帖、点赞、置顶、删除）
 *   7. 平台管理员增删与权限（support 不能删数据）
 *   8. 操作日志留痕
 */
const BASE = process.env.BASE || 'http://127.0.0.1:3210'

let pass = 0
let failN = 0
const ok = (name) => {
  pass++
  console.log('  ✓ ' + name)
}
const no = (name, extra) => {
  failN++
  console.log('  ✗ ' + name + (extra ? '  → ' + extra : ''))
}
const check = (name, cond, extra) => (cond ? ok(name) : no(name, extra))

async function api(path, body = {}, token) {
  const headers = { 'content-type': 'application/x-www-form-urlencoded' }
  if (token) headers.authorization = 'Bearer ' + token
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers,
    body: new URLSearchParams(
      Object.entries(body)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)]),
    ).toString(),
  })
  return res.json()
}

const rnd = () => Math.random().toString(36).slice(2, 8)

async function main() {
  console.log('\n=== 平台后台 / 站长社区 合同测试 ===\n')

  /* ---------------- 1. 登录与隔离 ---------------- */
  console.log('[1] 登录与身份隔离')
  const pl = await api('/platform/api/login', { username: 'platform', password: 'platform123' })
  check('平台管理员登录成功', pl.code === '1', pl.msg)
  if (pl.code !== '1') {
    console.log('  平台账号未初始化，先跑 npm run seed:platform')
    process.exit(1)
  }
  const pt = pl.token
  check('登录返回身份信息', !!pl.admin?.username && pl.admin.role === 'owner')

  const bossLogin = await api('/admin/api/login', { username: 'admin', password: 'admin123' })
  check('站长登录仍可用', bossLogin.code === '1', bossLogin.msg)
  const bt = bossLogin.token

  const crossA = await api('/platform/api/overview', {}, bt)
  check('站长令牌不能访问平台接口', crossA.code === '-1', JSON.stringify(crossA).slice(0, 90))

  const crossB = await api('/admin/api/apps_list', {}, pt)
  check('平台令牌不能冒充站长', crossB.code === '-1', JSON.stringify(crossB).slice(0, 90))

  const noTok = await api('/platform/api/overview', {})
  check('无令牌访问平台接口被拒', noTok.code === '-1')

  const me = await api('/platform/api/me', {}, pt)
  check('平台 /me 正常', me.code === '1' && me.admin.username === 'platform')

  /* ---------------- 2. 总览 ---------------- */
  console.log('\n[2] 平台概览')
  const ov = await api('/platform/api/overview', {}, pt)
  check('总览返回成功', ov.code === '1', ov.msg)
  check('统计含站长数', typeof ov.stats?.bosses === 'number' && ov.stats.bosses >= 1, JSON.stringify(ov.stats))
  check('统计含应用数', typeof ov.stats?.apps === 'number')
  check('趋势 14 天', Array.isArray(ov.trend?.days) && ov.trend.days.length === 14)
  check('趋势两端等长', ov.trend.bosses.length === 14 && ov.trend.users.length === 14)

  /* ---------------- 3. 站长管理 ---------------- */
  console.log('\n[3] 站长管理')
  const uname = 'tb' + rnd()
  const created = await api('/platform/api/boss_create', { username: uname, password: 'pass1234', email: `${uname}@t.com` }, pt)
  check('平台代建站长', created.code === '1', created.msg)
  const newId = created.id

  const dup = await api('/platform/api/boss_create', { username: uname, password: 'pass1234' }, pt)
  check('重复账号被拒', dup.code === '-1', dup.msg)

  const badName = await api('/platform/api/boss_create', { username: 'a b', password: 'pass1234' }, pt)
  check('非法账号被拒', badName.code === '-1')

  const list = await api('/platform/api/boss_list', { keyword: uname }, pt)
  check('站长列表可按关键字搜到', list.code === '1' && list.list.some((b) => b.username === uname), JSON.stringify(list.list?.length))
  check('列表带应用数', list.list?.every((b) => typeof b.apps === 'number'))

  const detail = await api('/platform/api/boss_details', { id: newId }, pt)
  check('站长详情可取', detail.code === '1' && detail.boss.username === uname, detail.msg)
  check('详情带统计块', detail.stats && typeof detail.stats.apps === 'number')

  // 新站长登录后台建应用
  const nl = await api('/admin/api/login', { username: uname, password: 'pass1234' })
  check('新站长能登录自己的后台', nl.code === '1', nl.msg)
  const nt = nl.token
  const napp = await api('/admin/api/api_create', { name: '测试应用' + rnd() }, nt)
  check('新站长能建应用', napp.code === '1', napp.msg)
  const appid = napp.app?.appid
  const appUuid = napp.app?.id

  // 冻结站点 → 终端接口被拒
  const frozen = await api('/platform/api/app_update', { id: appUuid, status: 'frozen', reason: '违规测试' }, pt)
  check('平台冻结应用', frozen.code === '1', frozen.msg)

  const termBefore = await api('/api/user_api_register', { appid, backstage: uname, user: 'u' + rnd(), pass: 'p123456' })
  check('冻结后终端接口被拒', termBefore.code === '-1' && /暂停服务/.test(termBefore.msg), JSON.stringify(termBefore))

  const bossSees = await api('/admin/api/apps_list', {}, nt)
  check('站长能看到自己应用被冻结', bossSees.list?.[0]?.status === 'frozen', JSON.stringify(bossSees.list?.[0]?.status))

  const unfrozen = await api('/platform/api/app_update', { id: appUuid, status: 'normal' }, pt)
  check('平台解冻应用', unfrozen.code === '1', unfrozen.msg)
  const termAfter = await api('/api/user_api_register', { appid, backstage: uname, user: 'u' + rnd(), pass: 'p123456' })
  check('解冻后终端接口恢复', termAfter.code === '1', JSON.stringify(termAfter).slice(0, 90))

  // 改名
  const renamed = await api('/platform/api/app_update', { id: appUuid, name: '平台改名OK' }, pt)
  check('平台可改应用名', renamed.code === '1', renamed.msg)
  const appList = await api('/platform/api/app_list', { keyword: appid }, pt)
  check('改名在列表里生效', appList.list?.[0]?.name === '平台改名OK', appList.list?.[0]?.name)

  // 迁移
  const moved = await api('/platform/api/app_transfer', { id: appUuid, username: 'admin' }, pt)
  check('应用可迁移给别的站长', moved.code === '1', moved.msg)
  const afterMove = await api('/admin/api/apps_list', {}, nt)
  check('原站长看不到被迁走的应用', !afterMove.list?.some((a) => a.appid === appid))
  const boss1apps = await api('/admin/api/apps_list', {}, bt)
  check('新站长能看到迁入的应用', boss1apps.list?.some((a) => a.appid === appid))
  await api('/platform/api/app_transfer', { id: appUuid, username: uname }, pt) // 迁回

  // 禁用站长
  const dis = await api('/platform/api/boss_update', { id: newId, status: 'disabled', reason: '测试禁用' }, pt)
  check('平台可禁用站长', dis.code === '1', dis.msg)
  const disabledLogin = await api('/admin/api/login', { username: uname, password: 'pass1234' })
  check('被禁用的站长无法登录', disabledLogin.code === '-1' && /禁用/.test(disabledLogin.msg), disabledLogin.msg)
  const termDisabled = await api('/api/user_api_register', { appid, backstage: uname, user: 'u' + rnd(), pass: 'p123456' })
  check('被禁用站长名下应用的终端接口也被拒', termDisabled.code === '-1', JSON.stringify(termDisabled).slice(0, 90))
  await api('/platform/api/boss_update', { id: newId, status: 'active' }, pt)

  // 改密 / 会员
  const rp = await api('/platform/api/boss_password', { id: newId, password: 'newpass99' }, pt)
  check('平台可重置站长密码', rp.code === '1', rp.msg)
  const loginNew = await api('/admin/api/login', { username: uname, password: 'newpass99' })
  check('新密码可登录', loginNew.code === '1', loginNew.msg)
  const shortPwd = await api('/platform/api/boss_password', { id: newId, password: '123' }, pt)
  check('过短密码被拒', shortPwd.code === '-1')

  const vip = await api('/platform/api/boss_vip', { id: newId, days: 30 }, pt)
  check('平台可赠送会员', vip.code === '1', vip.msg)
  const vipDetail = await api('/platform/api/boss_details', { id: newId }, pt)
  check('会员到期时间已写入', vipDetail.boss.vip_time > Math.floor(Date.now() / 1000))
  const vipBack = await api('/platform/api/boss_vip', { id: newId, days: -3650 }, pt)
  check('可扣减会员', vipBack.code === '1', vipBack.msg)

  /* ---------------- 4. 终端用户 ---------------- */
  console.log('\n[4] 终端用户')
  const ul = await api('/platform/api/user_list', { appid, size: 5 }, pt)
  check('平台能跨应用查终端用户', ul.code === '1' && Array.isArray(ul.list), ul.msg)
  if (ul.list?.length) {
    const uid = ul.list[0].id
    const banned = await api('/platform/api/user_update', { id: uid, status: 'banned', reason: '测试' }, pt)
    check('平台可封禁终端用户', banned.code === '1', banned.msg)
    const ul2 = await api('/platform/api/user_list', { appid, size: 50 }, pt)
    check('用户状态变为 banned', ul2.list.some((u) => u.id === uid && u.status === 'banned'))
    const unbanned = await api('/platform/api/user_update', { id: uid, status: 'active' }, pt)
    check('平台可解封', unbanned.code === '1')
  } else {
    no('终端用户列表为空，跳过封禁用例')
  }

  /* ---------------- 5. 站长社区 ---------------- */
  console.log('\n[5] 站长社区')
  const boards = await api('/platform/api/square_boards', {}, pt)
  check('社区默认板块已创建', boards.code === '1' && boards.list.length >= 3, JSON.stringify(boards.list?.length))
  const boardId = boards.list?.[0]?.id

  const boardsByBoss = await api('/admin/api/square_boards', {}, bt)
  check('站长也能读到同一批板块', boardsByBoss.code === '1' && boardsByBoss.list.length === boards.list.length)

  const title = '测试帖 ' + rnd()
  const post = await api('/platform/api/square_create', { board_id: boardId, title, content: '平台发的说明：本周维护。' }, pt)
  check('平台可在站长社区发帖', post.code === '1', post.msg)
  const postId = post.id

  const postByBoss = await api('/admin/api/square_create', { board_id: boardId, title: '站长提问 ' + rnd(), content: '大家怎么处理限流？' }, bt)
  check('站长可在站长社区发帖', postByBoss.code === '1', postByBoss.msg)
  const bossPostId = postByBoss.id

  const plist = await api('/admin/api/square_posts', { board_id: boardId, size: 50 }, bt)
  check('站长能看到平台发的帖', plist.list?.some((p) => p.id === postId))
  check('列表带作者角色', plist.list?.some((p) => p.role === 'platform'))
  check('所有站长共享同一片广场（无 app_id 隔离）', plist.total >= 2)

  const dp = await api('/admin/api/square_post', { id: postId }, bt)
  check('站长可看帖子详情', dp.code === '1' && dp.post.title === title, dp.msg)
  check('详情带「是否我发的」标记', dp.post.mine === false)

  const liked = await api('/platform/api/square_like', { type: 'post', id: bossPostId }, pt)
  check('平台可点赞站长帖', liked.code === '1' && liked.liked === 'true', liked.msg)
  const unliked = await api('/platform/api/square_like', { type: 'post', id: bossPostId }, pt)
  check('再次点击取消点赞', unliked.liked === 'false')

  const reply = await api('/admin/api/square_reply', { post_id: postId, content: '收到，谢谢平台' }, bt)
  check('站长可回复平台帖', reply.code === '1', reply.msg)
  const reply2 = await api('/admin/api/square_reply', { post_id: postId, parent_id: reply.id, content: '补充：有具体时间吗' }, bt)
  check('支持二级回复', reply2.code === '1', reply2.msg)

  const dp2 = await api('/platform/api/square_post', { id: postId }, pt)
  check('详情里能看到回复', dp2.replies.length === 2)
  check('回复计数同步', Number(dp2.post.replies) === 2, dp2.post.replies)

  const flags = await api('/platform/api/square_flag', { id: bossPostId, pinned: 1, spotlight: 1 }, pt)
  check('平台可置顶 / 加精华', flags.code === '1', flags.msg)
  const pinned = await api('/platform/api/square_posts', { size: 50 }, pt)
  check('置顶帖排在前面', pinned.list?.[0]?.id === bossPostId, pinned.list?.[0]?.title)

  const lock = await api('/platform/api/square_flag', { id: bossPostId, locked: 1 }, pt)
  check('平台可锁定帖子', lock.code === '1')
  const lockedReply = await api('/admin/api/square_reply', { post_id: bossPostId, content: '还能回吗' }, bt)
  check('锁定后站长不能再回', lockedReply.code === '-1' && /锁定/.test(lockedReply.msg), lockedReply.msg)

  const bossDelOther = await api('/admin/api/square_delete', { id: postId }, bt)
  check('站长不能删别人的帖子', bossDelOther.code === '-1', bossDelOther.msg)

  const mine = await api('/admin/api/square_mine', {}, bt)
  check('我的帖子列表', mine.code === '1' && mine.list.some((p) => p.id === bossPostId))

  const bossDelMine = await api('/admin/api/square_delete', { id: bossPostId }, bt)
  check('站长能删自己的帖', bossDelMine.code === '1', bossDelMine.msg)

  const platformDel = await api('/platform/api/square_delete', { id: postId }, pt)
  check('平台能删任何帖', platformDel.code === '1', platformDel.msg)

  /* ---------------- 6. 平台管理员 ---------------- */
  console.log('\n[6] 平台管理员')
  const supportName = 'sp' + rnd()
  const madeSupport = await api('/platform/api/admin_create', { username: supportName, password: 'sup12345', role: 'support', nickname: '客服小A' }, pt)
  check('owner 可新建客服账号', madeSupport.code === '1', madeSupport.msg)

  const supportLogin = await api('/platform/api/login', { username: supportName, password: 'sup12345' })
  check('客服可登录平台', supportLogin.code === '1', supportLogin.msg)
  const st = supportLogin.token
  check('客服角色是 support', supportLogin.admin.role === 'support')

  const spOverview = await api('/platform/api/overview', {}, st)
  check('客服可看总览', spOverview.code === '1')

  const spDelete = await api('/platform/api/boss_delete', { id: newId }, st)
  check('客服不能删除站长', spDelete.code === '-1' && /超级管理员/.test(spDelete.msg), spDelete.msg)

  const spCreate = await api('/platform/api/admin_create', { username: 'x' + rnd(), password: 'pass1234' }, st)
  check('客服不能新建平台账号', spCreate.code === '-1')

  const spSelf = await api('/platform/api/admin_update', { id: supportLogin.admin.id, nickname: '客服小B' }, st)
  check('客服可改自己昵称', spSelf.code === '1', spSelf.msg)

  const selfDel = await api('/platform/api/admin_delete', { id: pl.admin.id }, pt)
  check('不能删除自己', selfDel.code === '-1', selfDel.msg)

  const delSupport = await api('/platform/api/admin_delete', { id: supportLogin.admin.id }, pt)
  check('owner 可删除客服', delSupport.code === '1', delSupport.msg)

  /* ---------------- 7. 日志 ---------------- */
  console.log('\n[7] 操作日志')
  const logs = await api('/platform/api/log_list', { size: 100 }, pt)
  check('日志接口可用', logs.code === '1' && logs.total > 0, String(logs.total))
  const acts = new Set((logs.list || []).map((l) => l.action))
  check('记录了建站长', acts.has('boss.create'))
  check('记录了冻结应用', acts.has('app.freeze'))
  check('记录了登录', acts.has('platform.login'))
  check('记录了社区操作', acts.has('square.flag'))
  const flog = await api('/platform/api/log_list', { action: 'boss' }, pt)
  check('日志可按动作前缀筛', flog.list.every((l) => l.action.startsWith('boss')))

  /* ---------------- 8. 收尾：删除测试站长 ---------------- */
  console.log('\n[8] 清理')
  const del = await api('/platform/api/boss_delete', { id: newId }, pt)
  check('owner 可删除站长（连带应用）', del.code === '1', del.msg)
  const gone = await api('/admin/api/login', { username: uname, password: 'newpass99' })
  check('删除后无法登录', gone.code === '-1')
  const appGone = await api('/platform/api/app_list', { keyword: appid }, pt)
  check('名下应用也一并删除', appGone.total === 0, String(appGone.total))

  console.log(`\n=== 结果：${pass} 通过 / ${failN} 失败 ===\n`)
  process.exit(failN ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
