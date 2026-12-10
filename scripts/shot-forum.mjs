/**
 * 社区页面截图：登录 → 建两块版 → 发官方帖 → 截图三个标签页
 * 用 puppeteer-core + 本机 Edge
 */
import puppeteer from 'puppeteer-core'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = 'http://127.0.0.1:3210'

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
  return r.json()
}

const rnd = () => Math.random().toString(36).slice(2, 6)

async function main() {
  /* 打开浏览器 */
  const b = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox'],
    defaultViewport: { width: 1600, height: 1000, deviceScaleFactor: 2 },
  })
  const p = await b.newPage()

  const login = await api('/admin/api/login', { username: 'admin', password: 'admin123' })
  const token = login.token
  const apps = await api('/admin/api/apps_list', {}, token)
  const appid = apps.list[0].appid

  // 准备演示数据
  const b1 = await api('/admin/api/forum_board_create', { appid, name: '综合讨论', intro: '随便聊聊，什么都可以', icon: '💬', sort: 10 }, token)
  const b2 = await api('/admin/api/forum_board_create', { appid, name: '问题求助', intro: '遇到问题来这里提问', icon: '🆘', sort: 20 }, token)
  const b3 = await api('/admin/api/forum_board_create', { appid, name: '官方公告', intro: '版本更新与重要通知', icon: '📢', sort: 1, post_min_role: 'admin' }, token)

  await api('/admin/api/forum_post_create', { appid, board_id: b3.id, title: 'v1.2.1 已发布：社区功能上线', content: '本次更新带来两大变化：\n\n1. 全新社区模块，支持板块、发帖、回复、点赞\n2. 接口文档新增社区分类\n\n欢迎反馈使用体验。', pinned: 'true' }, token)
  await api('/admin/api/forum_post_create', { appid, board_id: b1.id, title: '大家平时都用什么客户端？', content: '想了解一下大家都用什么工具对接接口。' }, token)
  await api('/admin/api/forum_post_create', { appid, board_id: b2.id, title: '签到接口返回 code=0 是什么情况', content: '今天签到一直返回 code=0，提示功能已关闭，是站长关了签到吗？' }, token)

  /* 打开页面：走真实登录，避免 localStorage 注入被 loadMe 冲掉 */
  await p.goto(BASE + '/#/login', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 400))
  await p.keyboard.press('Escape') // 跳过开场动画
  await new Promise((r) => setTimeout(r, 1400))

  const inputs = await p.$$('input')
  await inputs[0].type('admin')
  await inputs[1].type('admin123')
  await p.click('button.primary')
  await new Promise((r) => setTimeout(r, 1800))

  await p.goto(BASE + '/#/forum', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 1500))

  // 摘掉可能存在的开场动画遮罩
  await p.evaluate(() => {
    document.querySelectorAll('div').forEach((d) => {
      const s = getComputedStyle(d)
      if (s.position === 'fixed' && Number(s.zIndex) > 1000) d.remove()
    })
  })

  await p.screenshot({ path: 'screenshots/forum-posts.png', fullPage: true })
  console.log('  ✓ screenshots/forum-posts.png')

  // 板块标签
  const tabs = await p.$$('.tabs button')
  if (tabs[1]) {
    await tabs[1].click()
    await new Promise((r) => setTimeout(r, 900))
    await p.screenshot({ path: 'screenshots/forum-boards.png', fullPage: true })
    console.log('  ✓ screenshots/forum-boards.png')
  }

  // 回复标签
  if (tabs[2]) {
    await tabs[2].click()
    await new Promise((r) => setTimeout(r, 900))
    await p.screenshot({ path: 'screenshots/forum-replies.png', fullPage: true })
    console.log('  ✓ screenshots/forum-replies.png')
  }

  // 帖子详情弹窗
  if (tabs[0]) {
    await tabs[0].click()
    await new Promise((r) => setTimeout(r, 800))
    const link = await p.$('.forum-title')
    if (link) {
      await link.click()
      await new Promise((r) => setTimeout(r, 900))
      await p.screenshot({ path: 'screenshots/forum-detail.png' })
      console.log('  ✓ screenshots/forum-detail.png')
    }
  }

  await b.close()
  console.log('截图完成')
}

main().catch((e) => {
  console.error('截图失败：', e.message)
  process.exit(1)
})
