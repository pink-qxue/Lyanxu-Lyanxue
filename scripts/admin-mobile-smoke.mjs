/**
 * 站长移动端（管理台）接口冒烟测试
 *
 * 完全按 mobile/utils/request.js 的方式调用：
 *   POST + form-urlencoded + Authorization: Bearer <token> + appid
 */
const BASE = process.env.BASE || 'http://127.0.0.1:3210'
const APPID = process.env.APPID || 'demo0001'
const BOSS = process.env.BACKSTAGE || 'admin'

let pass = 0
let fail = 0

function check(name, ok, extra) {
  if (ok) {
    pass++
    console.log('  ✓', name)
  } else {
    fail++
    console.log('  ✗', name, extra !== undefined ? '→ ' + JSON.stringify(extra).slice(0, 200) : '')
  }
}

function encode(obj) {
  return Object.keys(obj)
    .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(obj[k])))
    .join('&')
}

async function call(path, params = {}, token) {
  const header = { 'content-type': 'application/x-www-form-urlencoded' }
  if (token) header.authorization = 'Bearer ' + token
  const res = await fetch(BASE + path, { method: 'POST', headers: header, body: encode(params) })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch (e) {}
  return { status: res.status, json, text }
}

const stamp = Date.now().toString().slice(-8)
const bossName = 'mb' + stamp
const bossPass = 'mm123456'
const userName = 'mu' + stamp

console.log('\n【1】站长注册 / 登录 / 身份')
const reg = await call('/admin/api/register', { username: bossName, password: bossPass, email: `${bossName}@test.local` })
check('站长注册', reg.json?.code === '1' && !!reg.json.token, reg.json)
check('注册返回空应用列表', Array.isArray(reg.json?.apps) && reg.json.apps.length === 0, reg.json?.apps)
let token = reg.json?.token

const me = await call('/admin/api/me', {}, token)
check('me 校验令牌', me.json?.code === '1' && me.json.admin?.username === bossName, me.json)

const badToken = await call('/admin/api/me', {}, 'bogus.token.value')
check('坏令牌被拒', badToken.json?.code === '-1', badToken.json)

const dup = await call('/admin/api/register', { username: bossName, password: bossPass })
check('重复注册被拒', dup.json?.code === '-1', dup.json)

const shortPass = await call('/admin/api/register', { username: 'z' + stamp, password: '123' })
check('短密码被拒', shortPass.json?.code === '-1', shortPass.json)

console.log('\n【2】应用管理')
const created = await call('/admin/api/api_create', { name: '手机端测试应用' }, token)
check('新建应用', created.json?.code === '1' && !!created.json.app?.appid, created.json)
const newAppid = created.json?.app?.appid
const appList = await call('/admin/api/apps_list', {}, token)
check('应用列表包含新应用', appList.json?.code === '1' && appList.json.list.some((a) => a.appid === newAppid), appList.json?.list?.length)

const emptyStat = await call('/admin/api/statistics_obtain', { appid: newAppid }, token)
check('新应用概览全为 0', emptyStat.json?.code === '1' && emptyStat.json.user === 0, emptyStat.json)

const statNoApp = await call('/admin/api/statistics_obtain', {}, token)
check('缺 appid 被拒', statNoApp.json?.code === '-1', statNoApp.json)

const cross = await call('/admin/api/statistics_obtain', { appid: APPID }, token)
check('越权访问别人的应用被拒', cross.json?.code === '-1', cross.json)

console.log('\n【3】用演示站长操作 demo 应用')
const login = await call('/admin/api/login', { username: 'admin', password: 'admin123' })
check('演示站长登录', login.json?.code === '1', login.json?.msg)
const tk = login.json?.token
check('登录返回应用列表', Array.isArray(login.json?.apps) && login.json.apps.length > 0, login.json?.apps?.length)

const stats = await call('/admin/api/statistics_obtain', { appid: APPID }, tk)
check('概览统计字段齐全', stats.json?.code === '1' && typeof stats.json.user === 'number' && typeof stats.json.feedback_pending === 'number', stats.json)

const trend = await call('/admin/api/statistics_details', { appid: APPID, type: 'monthstart' }, tk)
check('启动趋势', trend.json?.code === '1' && Array.isArray(trend.json.list), trend.json)

console.log('\n【4】终端用户（测试对象）')
const uReg = await call('/api/user_api_register', { appid: APPID, backstage: BOSS, user: userName, pass: '123456', name: '手机测试用户' })
check('注册终端用户', uReg.json?.code === '1', uReg.json)

const list = await call('/admin/api/user_list', { appid: APPID, page: 1, limit: 5, keyword: userName }, tk)
check('用户搜索', list.json?.code === '1' && list.json.list.length >= 1, list.json?.code)
check('列表带 stats', !!list.json?.stats && typeof list.json.stats.total === 'number', list.json?.stats)
const target = list.json?.list?.find((u) => u.user === userName)
check('搜到目标用户', !!target, list.json?.list?.length)

const detail = await call('/admin/api/user_query_details', { appid: APPID, user: userName }, tk)
check('用户详情含流水与订单', detail.json?.code === '1' && Array.isArray(detail.json.coins) && Array.isArray(detail.json.orders), detail.json?.code)

console.log('\n【5】用户操作')
const add = await call('/admin/api/user_api_coin', { appid: APPID, user: userName, type: 'plus', value: 500 }, tk)
check('加金币', add.json?.code === '1' && add.json.coin >= 500, add.json)

const sub = await call('/admin/api/user_api_coin', { appid: APPID, user: userName, type: 'reduce', value: 100 }, tk)
check('扣金币', sub.json?.code === '1' && sub.json.coin === Number(add.json?.coin) - 100, sub.json)

const over = await call('/admin/api/user_api_coin', { appid: APPID, user: userName, type: 'reduce', value: 999999 }, tk)
check('扣超余额被拒', over.json?.code === '-1', over.json)

const vip = await call('/admin/api/user_vip', { appid: APPID, user: userName, type: 'plus', pay: 'd', value: 7 }, tk)
check('加会员 7 天', vip.json?.code === '1' && vip.json.vip === 'true', vip.json)

const vip2 = await call('/admin/api/user_vip', { appid: APPID, user: userName, type: 'reduce', pay: 'd', value: 3 }, tk)
check('减会员 3 天', vip2.json?.code === '1' && vip2.json.viptime < vip.json.viptime, vip2.json)

const ban = await call('/admin/api/user_api_ban', { appid: APPID, user: userName, days: 3 }, tk)
check('封禁 3 天', ban.json?.code === '1', ban.json)

const bannedLogin = await call('/api/user_api_land', { appid: APPID, backstage: BOSS, user: userName, pass: '123456' })
check('被封禁用户无法登录', bannedLogin.json?.code === '-2', bannedLogin.json)

const unban = await call('/admin/api/user_api_ban', { appid: APPID, user: userName, type: 'unban' }, tk)
check('解封', unban.json?.code === '1', unban.json)

const reLogin = await call('/api/user_api_land', { appid: APPID, backstage: BOSS, user: userName, pass: '123456' })
check('解封后可登录', reLogin.json?.code === '1', reLogin.json)

console.log('\n【6】卡密生成 / 作废')
const gen = await call('/admin/api/dense_api_establish', { appid: APPID, type: 'coin', amount: 50, count: 3, note: '手机端冒烟' }, tk)
check('批量生成 3 张', gen.json?.code === '1' && gen.json.list?.length === 3, gen.json)

const genVip = await call('/admin/api/dense_api_establish', { appid: APPID, type: 'vip', amount: 7, count: 1 }, tk)
check('生成会员卡', genVip.json?.code === '1' && genVip.json.list?.length === 1, genVip.json)

const vipCode = genVip.json?.list?.[0]
if (vipCode) {
  const useVip = await call('/api/dense_api_use', { appid: APPID, backstage: BOSS, user: userName, pass: '123456', dense: vipCode })
  check('会员卡兑换成功', useVip.json?.code === '1' && useVip.json.type === 'vip' && useVip.json.days === 7, useVip.json)
}

const codeList = await call('/admin/api/dense_obtain_list', { appid: APPID, page: 1, limit: 20, status: 'unused' }, tk)
check('卡密列表 + stats', codeList.json?.code === '1' && Array.isArray(codeList.json.list) && !!codeList.json.stats, codeList.json?.stats)

const revokeTarget = codeList.json?.list?.find((c) => (gen.json?.list || []).includes(c.code))
if (revokeTarget) {
  const rev = await call('/admin/api/dense_api_delete', { appid: APPID, id: revokeTarget.id }, tk)
  check('作废未使用卡密', rev.json?.code === '1', rev.json)

  const revokedList = await call('/admin/api/dense_obtain_list', { appid: APPID, page: 1, limit: 50, status: 'revoked' }, tk)
  const revoked = revokedList.json?.list?.find((c) => c.id === revokeTarget.id)
  check('作废后 status=revoked', revoked?.status === 'revoked', revoked?.status)

  const usedRevoke = await call('/api/dense_api_use', { appid: APPID, backstage: BOSS, user: userName, pass: '123456', dense: revokeTarget.code })
  check('作废的卡密不能兑换', usedRevoke.json?.code === '-1', usedRevoke.json)
} else {
  check('作废未使用卡密', false, '未找到刚生成的卡密')
}

console.log('\n【7】商品管理')
const shopBefore = await call('/admin/api/shop_obtain_list', { appid: APPID }, tk)
check('商品列表', shopBefore.json?.code === '1' && Array.isArray(shopBefore.json.list), shopBefore.json?.code)

const madeItem = await call(
  '/admin/api/shop_api_establish',
  { appid: APPID, name: '手机端测试商品' + stamp, coin: 30, stock: 9, deliver: 'TEST-DELIVER-CODE', introduce: '冒烟测试', status: 'on_sale' },
  tk,
)
check('新建商品', madeItem.json?.code === '1' && !!madeItem.json.id, madeItem.json)
const itemId = madeItem.json?.id

if (itemId) {
  const off = await call('/admin/api/shop_api_modify', { appid: APPID, id: itemId, status: 'off_sale' }, tk)
  check('下架商品', off.json?.code === '1', off.json)

  const after = await call('/admin/api/shop_obtain_list', { appid: APPID }, tk)
  const row = after.json?.list?.find((x) => x.id === itemId)
  check('列表里状态为 off_sale', row?.status === 'off_sale', row?.status)

  const on = await call('/admin/api/shop_api_modify', { appid: APPID, id: itemId, status: 'on_sale', coin: 35 }, tk)
  check('重新上架并改价', on.json?.code === '1', on.json)

  const del = await call('/admin/api/shop_api_delete', { appid: APPID, id: itemId }, tk)
  check('删除商品', del.json?.code === '1', del.json)
} else {
  check('商品增删改', false, '未拿到商品 id')
}

console.log('\n【8】意见反馈')
const fbSend = await call('/api/feedback_api_send', { appid: APPID, backstage: BOSS, user: userName, pass: '123456', content: '手机端管理台冒烟反馈 ' + stamp })
check('用户提交反馈', fbSend.json?.code === '1', fbSend.json)

const fbList = await call('/admin/api/feedback_api_list', { appid: APPID }, tk)
check('管理端反馈列表 + pending', fbList.json?.code === '1' && Array.isArray(fbList.json.list) && typeof fbList.json.pending === 'number', fbList.json?.pending)
const fb = fbList.json?.list?.find((f) => String(f.content).includes(stamp))
check('找到刚提交的反馈', !!fb, fbList.json?.list?.length)

if (fb) {
  const reply = await call('/admin/api/feedback_reply', { appid: APPID, id: fb.id, reply: '已收到，感谢反馈！' }, tk)
  check('回复反馈', reply.json?.code === '1', reply.json)

  const fbList2 = await call('/admin/api/feedback_api_list', { appid: APPID }, tk)
  const fb2 = fbList2.json?.list?.find((f) => f.id === fb.id)
  check('状态变为已回复', fb2?.status === 'replied' && fb2.reply.includes('感谢'), fb2)

  const fbDel = await call('/admin/api/feedback_api_delete', { appid: APPID, id: fb.id }, tk)
  check('删除反馈', fbDel.json?.code === '1', fbDel.json)
}

console.log('\n【9】站长自己（改密码 / 改邮箱）')
const mail = await call('/admin/api/email', { email: `n${stamp}@test.local` }, token)
check('改邮箱', mail.json?.code === '1', mail.json)

const pwd = await call('/admin/api/password', { oldpass: bossPass, newpass: 'nn123456' }, token)
check('改密码', pwd.json?.code === '1', pwd.json)

const oldLogin = await call('/admin/api/login', { username: bossName, password: bossPass })
check('旧密码登录失败', oldLogin.json?.code === '-1', oldLogin.json)

const newLogin = await call('/admin/api/login', { username: bossName, password: 'nn123456' })
check('新密码登录成功', newLogin.json?.code === '1', newLogin.json)
token = newLogin.json?.token

const badPwd = await call('/admin/api/password', { oldpass: 'wrongpass', newpass: 'xxxxxx' }, token)
check('原密码错误被拒', badPwd.json?.code === '-1', badPwd.json)

console.log('\n【10】清理')
const delUser = await call('/admin/api/user_api_delete', { appid: APPID, user: userName }, tk)
check('删除测试用户', delUser.json?.code === '1', delUser.json)
if (newAppid) {
  const delApp = await call('/admin/api/api_delete', { appid: newAppid }, token)
  check('删除测试应用', delApp.json?.code === '1', delApp.json)
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
