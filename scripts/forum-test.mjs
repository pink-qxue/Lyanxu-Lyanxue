/**
 * 社区 / 论坛接口测试
 *
 * 覆盖：建版 → 用户发帖 → 列表/搜索 → 详情 → 回复/二级回复 → 点赞 →
 *       站长审核（置顶/锁定/隐藏/删除）→ 我的帖子 → 删除自己的帖子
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
  /* ---------- 准备：站长登录 + 一个应用 ---------- */
  const login = await api('/admin/api/login', { username: 'admin', password: 'admin123' })
  if (login.code !== '1') {
    console.log('站长登录失败，先跑 npm run seed', login.msg)
    process.exit(1)
  }
  const token = login.token

  const apps = await api('/admin/api/apps_list', {}, token)
  const appid = apps.list?.[0]?.appid
  if (!appid) {
    console.log('没有可用应用')
    process.exit(1)
  }
  const A = { appid }

  /* ---------- 1. 板块 ---------- */
  console.log('\n【1】板块管理')
  const bname = '综合讨论' + rnd()
  const created = await api('/admin/api/forum_board_create', { ...A, name: bname, intro: '随便聊聊', icon: '💬', sort: 10 }, token)
  check('新建板块', created.code === '1', created.msg)
  const boardId = created.id

  const dup = await api('/admin/api/forum_board_create', { ...A, name: bname }, token)
  check('同名板块被拒', dup.code === '-1', dup.msg)

  const boards = await api('/admin/api/forum_board_list', A, token)
  check('板块列表可读', boards.code === '1' && boards.list.some((b) => b.id === boardId))

  const upd = await api('/admin/api/forum_board_update', { ...A, id: boardId, intro: '改过的简介', sort: 5 }, token)
  check('修改板块', upd.code === '1', upd.msg)

  /* ---------- 2. 终端用户 ---------- */
  console.log('\n【2】终端用户发帖')
  const uname = 'tester' + rnd()
  const reg = await api('/api/user_api_register', { ...A, backstage: 'admin', user: uname, pass: 'test1234', name: uname })
  check('注册测试用户', reg.code === '1', reg.msg)
  const U = { ...A, backstage: 'admin', user: uname, pass: 'test1234' }

  // 未登录发帖应被拒
  const noAuth = await api('/api/forum_post_create', { ...A, board_id: boardId, title: 'x', content: 'y' })
  check('未登录不能发帖', noAuth.code === '-1', noAuth.msg)

  const post = await api('/api/forum_post_create', { ...U, board_id: boardId, title: '第一条帖子', content: '这是正文内容，测试搜索关键词AB12。' })
  check('用户发帖成功', post.code === '1', post.msg)
  const postId = post.id

  const empt = await api('/api/forum_post_create', { ...U, board_id: boardId, title: '', content: 'x' })
  check('空标题被拒', empt.code === '-1', empt.msg)

  const badBoard = await api('/api/forum_post_create', { ...U, board_id: 'not-exist', title: 't', content: 'c' })
  check('不存在的板块被拒', badBoard.code === '-1', badBoard.msg)

  /* ---------- 3. 列表 / 搜索 ---------- */
  console.log('\n【3】列表与搜索')
  const list = await api('/api/forum_post_list', { ...U, board_id: boardId })
  check('帖子列表包含新帖', list.code === '1' && list.list.some((x) => x.id === postId))
  check('列表项不含完整正文', list.list[0] && list.list[0].content === undefined)
  check('列表返回摘要', !!list.list.find((x) => x.id === postId)?.excerpt)

  const byKw = await api('/api/forum_post_list', { ...U, keyword: 'AB12' })
  check('按关键词搜索命中', byKw.code === '1' && byKw.list.some((x) => x.id === postId))
  const noKw = await api('/api/forum_post_list', { ...U, keyword: 'ZZZ不存在' })
  check('无结果关键词为空', noKw.code === '1' && noKw.list.length === 0)

  /* ---------- 4. 详情 ---------- */
  console.log('\n【4】帖子详情')
  const det = await api('/api/forum_post_details', { ...U, id: postId })
  check('详情返回正文', det.code === '1' && det.post.content.includes('AB12'))
  check('详情带板块名', det.code === '1' && det.post.board_name === bname)
  check('初始未点赞', det.post.liked === 'false')

  const det2 = await api('/api/forum_post_details', { ...U, id: postId })
  check('浏览量递增', det2.post.views >= det.post.views + 1, `${det.post.views} → ${det2.post.views}`)

  const miss = await api('/api/forum_post_details', { ...U, id: 'nope' })
  check('不存在的帖子报错', miss.code === '-1', miss.msg)

  /* ---------- 5. 回复 ---------- */
  console.log('\n【5】回复')
  const rep = await api('/api/forum_reply_create', { ...U, post_id: postId, content: '一楼是我的' })
  check('发回复成功', rep.code === '1', rep.msg)
  const repId = rep.id

  const rep2 = await api('/api/forum_reply_create', { ...U, post_id: postId, content: '二级回复', parent_id: repId })
  check('二级回复成功', rep2.code === '1', rep2.msg)

  const badParent = await api('/api/forum_reply_create', { ...U, post_id: postId, content: 'x', parent_id: 'nope' })
  check('父楼层不存在被拒', badParent.code === '-1', badParent.msg)

  const det3 = await api('/api/forum_post_details', { ...U, id: postId })
  check('详情带两条回复', det3.replies.length === 2, '实际 ' + det3.replies.length)
  check('二级回复 parent_id 正确', det3.replies.find((r) => r.id === rep2.id)?.parent_id === repId)
  check('帖子回复数更新为 2', Number(det3.post.replies) === 2, String(det3.post.replies))

  /* ---------- 6. 点赞 ---------- */
  console.log('\n【6】点赞')
  const like1 = await api('/api/forum_like', { ...U, id: postId })
  check('点赞成功', like1.code === '1' && like1.liked === 'true', like1.msg)
  check('点赞数 1', Number(like1.likes) === 1, String(like1.likes))

  const like2 = await api('/api/forum_like', { ...U, id: postId })
  check('再点一次取消点赞', like2.code === '1' && like2.liked === 'false')
  check('点赞数回到 0', Number(like2.likes) === 0, String(like2.likes))

  await api('/api/forum_like', { ...U, id: postId })
  const detLiked = await api('/api/forum_post_details', { ...U, id: postId })
  check('详情显示已点赞', detLiked.post.liked === 'true')

  // 站长点赞同一帖（不同身份，应独立计数）
  const bossLike = await api('/api/forum_like', { ...A, backstage: 'admin', password: 'admin123', id: postId })
  check('站长也能点赞', bossLike.code === '1' && Number(bossLike.likes) === 2, bossLike.msg)

  /* ---------- 7. 我的帖子 ---------- */
  console.log('\n【7】我的帖子')
  const mine = await api('/api/forum_my_posts', { ...U })
  check('我的帖子包含该帖', mine.code === '1' && mine.list.some((x) => x.id === postId))
  check('我的帖子总数正确', Number(mine.total) >= 1, String(mine.total))

  /* ---------- 8. 站长审核 ---------- */
  console.log('\n【8】站长审核')
  const pin = await api('/admin/api/forum_post_flag', { ...A, id: postId, pinned: 'true' }, token)
  check('置顶成功', pin.code === '1', pin.msg)

  const listPinned = await api('/api/forum_post_list', { ...U, board_id: boardId })
  check('置顶帖排在首位', listPinned.list[0]?.id === postId, listPinned.list[0]?.id)

  const lock = await api('/admin/api/forum_post_flag', { ...A, id: postId, locked: 'true' }, token)
  check('锁定成功', lock.code === '1', lock.msg)

  const repLocked = await api('/api/forum_reply_create', { ...U, post_id: postId, content: '锁了还能回吗' })
  check('锁定后不能回复', repLocked.code === '-1', repLocked.msg)

  const hide = await api('/admin/api/forum_post_flag', { ...A, id: postId, status: 'hidden' }, token)
  check('隐藏成功', hide.code === '1', hide.msg)

  const listAfterHide = await api('/api/forum_post_list', { ...U, board_id: boardId })
  check('隐藏后用户侧看不到', !listAfterHide.list.some((x) => x.id === postId))

  const adminList = await api('/admin/api/forum_post_list', { ...A, status: 'hidden' }, token)
  check('站长能看到隐藏帖', adminList.list.some((x) => x.id === postId))

  await api('/admin/api/forum_post_flag', { ...A, id: postId, status: 'normal', locked: 'false' }, token)

  /* ---------- 9. 站长发帖 ---------- */
  console.log('\n【9】站长官方发帖')
  const bossPost = await api('/admin/api/forum_post_create', { ...A, board_id: boardId, title: '官方公告', content: '站长亲自发' }, token)
  check('站长发帖成功', bossPost.code === '1', bossPost.msg)

  const bossDet = await api('/admin/api/forum_post_details', { ...A, id: bossPost.id }, token)
  check('站长帖标记为 admin', bossDet.post.role === 'admin', bossDet.post.role)

  // 不带板块过滤，避免被置顶帖挤出第一页
  const userSees = await api('/api/forum_post_list', { ...U, limit: 50 })
  check('用户能看到官方帖', userSees.list.some((x) => x.id === bossPost.id))
  check('官方帖 role 正确', userSees.list.find((x) => x.id === bossPost.id)?.role === 'admin')

  /* ---------- 10. 概览 ---------- */
  console.log('\n【10】社区概览')
  const ov = await api('/admin/api/forum_overview', A, token)
  check('概览返回统计', ov.code === '1' && ov.boards >= 1 && ov.posts >= 2, JSON.stringify({ b: ov.boards, p: ov.posts }))
  check('概览带最新帖子', Array.isArray(ov.latest) && ov.latest.length > 0)

  /* ---------- 11. 删除 ---------- */
  console.log('\n【11】删除')
  const delReply = await api('/admin/api/forum_reply_delete', { ...A, id: rep2.id }, token)
  check('站长删回复', delReply.code === '1', delReply.msg)

  const myDel = await api('/api/forum_post_delete', { ...U, id: postId })
  check('用户删自己的帖', myDel.code === '1', myDel.msg)
  const afterDel = await api('/api/forum_post_details', { ...U, id: postId })
  check('删除后详情不可读', afterDel.code === '-1', afterDel.msg)

  /* ---------- 12. 越权 ---------- */
  console.log('\n【12】越权防护')
  const other = 'other' + rnd()
  await api('/api/user_api_register', { ...A, backstage: 'admin', user: other, pass: 'test1234', name: other })
  const O = { ...A, backstage: 'admin', user: other, pass: 'test1234' }
  const steal = await api('/api/forum_post_delete', { ...O, id: bossPost.id })
  check('他人不能删站长帖', steal.code === '-1', steal.msg)

  const repSteal = await api('/api/forum_reply_delete', { ...O, id: repId })
  check('他人不能删别人回复', repSteal.code === '-1', repSteal.msg)

  /* ---------- 清理 ---------- */
  console.log('\n【13】清理')
  await api('/admin/api/forum_board_delete', { ...A, id: boardId }, token)
  check('删除板块', true)
  const afterBoard = await api('/admin/api/forum_board_list', A, token)
  check('板块已从列表消失', !afterBoard.list.some((b) => b.id === boardId))

  await api('/admin/api/user_whole_delete', { ...A, user: uname }, token).catch(() => {})
  await api('/admin/api/user_whole_delete', { ...A, user: other }, token).catch(() => {})

  console.log(`\n结果：${pass} 通过 / ${failN} 失败`)
  process.exit(failN ? 1 : 0)
}

main().catch((e) => {
  console.error('测试异常：', e)
  process.exit(1)
})
