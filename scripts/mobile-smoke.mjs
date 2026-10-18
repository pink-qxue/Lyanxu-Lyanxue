/**
 * 移动端接口冒烟测试
 * 完全按 mobile/utils/request.js 的方式调用：POST + form-urlencoded + appid/backstage/user/pass
 */
const BASE = process.env.BASE || 'http://127.0.0.1:3210'
const APPID = process.env.APPID || 'demo0001'
const BACKSTAGE = process.env.BACKSTAGE || 'admin'

let pass = 0
let fail = 0

function check(name, ok, extra) {
  if (ok) {
    pass++
    console.log('  ✓', name)
  } else {
    fail++
    console.log('  ✗', name, extra ? '→ ' + JSON.stringify(extra) : '')
  }
}

function encode(obj) {
  return Object.keys(obj)
    .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(obj[k])))
    .join('&')
}

async function call(path, params = {}) {
  const body = { appid: APPID, backstage: BACKSTAGE, ...params }
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: encode(body),
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch (e) {}
  return { status: res.status, json, text }
}

const uname = 'm' + Date.now().toString().slice(-8)

console.log('\n【1】无需登录的接口')
const notice = await call('/api/notice_obtain')
check('公告', notice.json?.code === '1', notice.json)
const stats = await call('/api/statistics_obtain')
check('统计', stats.json?.code === '1' && typeof stats.json.user === 'number', stats.json)
const rel = await call('/api/update_obtain')
check('更新信息', rel.json?.code === '1', rel.json)
const addStat = await call('/api/statistics_add')
check('启动打点', addStat.json?.code === '1', addStat.json)

console.log('\n【2】注册 + 登录')
const reg = await call('/api/user_api_register', { user: uname, pass: '123456', name: '移动端测试' })
check('注册', reg.json?.code === '1', reg.json)
const login = await call('/api/user_api_land', { user: uname, pass: '123456' })
check('登录', login.json?.code === '1', login.json)
const auth = { user: uname, pass: '123456' }
check('登录返回金币字段', typeof login.json?.coin === 'number', login.json?.coin)
check('登录返回签到状态', login.json?.sign === 'false' || login.json?.sign === 'true', login.json?.sign)

console.log('\n【3】首页签到')
const sign = await call('/api/user_api_sign', auth)
check('签到成功', sign.json?.code === '1', sign.json)
const sign2 = await call('/api/user_api_sign', auth)
check('重复签到被拒', sign2.json?.code === '-1', sign2.json)

console.log('\n【4】商城')
const list = await call('/api/shop_api_list')
check('商品列表', list.json?.code === '1' && Array.isArray(list.json.list), list.json)
const item = list.json?.list?.find((x) => Number(x.coin) > 0) || list.json?.list?.[0]
check('有可购商品', !!item, list.json)
if (item) {
  const detail = await call('/api/shop_api_details', { id: item.id })
  check('商品详情', detail.json?.code === '1' && detail.json.id === item.id, detail.json)
  const search = await call('/api/shop_api_search', { keyword: item.name.slice(0, 2) })
  check('商品搜索', search.json?.code === '1' && Array.isArray(search.json.list), search.json?.code)
}

console.log('\n【5】卡密兑换（管理端生成 → 移动端兑换）')
const adminLogin = await call('/admin/api/login', { username: 'admin', password: 'admin123' })
check('管理端登录', adminLogin.json?.code === '1', adminLogin.json?.msg)
const token = adminLogin.json?.token
const gen = await fetch(BASE + '/admin/api/dense_api_establish', {
  method: 'POST',
  headers: {
    'content-type': 'application/x-www-form-urlencoded',
    authorization: 'Bearer ' + token,
  },
  body: encode({ appid: APPID, type: 'coin', amount: 50, count: 1 }),
}).then((r) => r.json())
check('生成卡密', gen?.code === '1' && gen.list?.length === 1, gen)
const code = gen?.list?.[0]
if (code) {
  const use = await call('/api/dense_api_use', { ...auth, dense: code })
  check('卡密兑换到账', use.json?.code === '1' && use.json.type === 'coin', use.json)
  const use2 = await call('/api/dense_api_use', { ...auth, dense: code })
  check('同一张卡重复兑换被拒', use2.json?.code === '-1', use2.json)
}

console.log('\n【6】文档')
const docs = await call('/api/dense_obtain_list', auth)
check('文档列表', docs.json?.code === '1' && Array.isArray(docs.json.list), docs.json?.code)
if (docs.json?.list?.length) {
  const one = docs.json.list[0]
  const q = await call('/api/file_api_query', { id: one.id })
  check('文档详情', q.json?.code === '1' && q.json.title === one.title, q.json?.code)
} else {
  console.log('  - 无文档，跳过详情校验')
}

console.log('\n【7】反馈')
const send = await call('/api/feedback_api_send', { ...auth, content: '移动端冒烟测试反馈 ' + uname })
check('提交反馈', send.json?.code === '1', send.json)
const fbList = await call('/api/feedback_api_list', auth)
check('我的反馈列表', fbList.json?.code === '1' && Array.isArray(fbList.json.list), fbList.json?.code)
const mine = fbList.json?.list?.find((f) => f.content.includes(uname))
check('能看到自己刚提交的反馈', !!mine, fbList.json?.list?.length)
if (mine) {
  const del = await call('/api/feedback_api_delete', { ...auth, id: mine.id })
  check('删除自己的反馈', del.json?.code === '1', del.json)
}

console.log('\n【8】资料修改')
const mName = await call('/api/user_modify_name', { ...auth, name: '改过的昵称' })
check('改昵称', mName.json?.code === '1', mName.json)
const mSign = await call('/api/user_modify_autograph', { ...auth, autograph: '移动端一行签名' })
check('改签名', mSign.json?.code === '1', mSign.json)
const mPass = await call('/api/user_modify_pass', { user: uname, pass: '123456', password: '654321' })
check('改密码', mPass.json?.code === '1', mPass.json)
const relogin = await call('/api/user_api_land', { user: uname, pass: '654321' })
check('新密码可登录', relogin.json?.code === '1', relogin.json)

console.log(`\n结果：${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
