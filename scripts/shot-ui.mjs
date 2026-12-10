/**
 * UI 统一风格截图：开场动画 / 站长登录 / 站长后台 / 社区 / 平台后台全页
 * 用 puppeteer-core + 本机 Edge
 *
 * 用法：node scripts/shot-ui.mjs [base]
 */
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = process.argv[2] || 'http://127.0.0.1:3210'
const OUT = 'screenshots'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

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

/** 摘掉可能残留的固定定位遮罩层 */
async function clearOverlay(p) {
  await p.evaluate(() => {
    document.querySelectorAll('div').forEach((d) => {
      const s = getComputedStyle(d)
      if (s.position === 'fixed' && Number(s.zIndex) > 1000) d.remove()
    })
  })
}

async function shot(p, name, full = false) {
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full })
  console.log('  ✓', `${OUT}/${name}.png`)
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })

  const b = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox'],
    defaultViewport: { width: 1600, height: 1000, deviceScaleFactor: 2 },
  })
  const p = await b.newPage()

  /* ---------- 1. 开场动画原貌（不按 Esc） ---------- */
  await p.goto(BASE + '/#/login', { waitUntil: 'networkidle0' })
  await wait(900)
  await shot(p, 'ui-00-intro')
  await p.keyboard.press('Escape')
  await wait(500)

  /* ---------- 2. 站长登录页 ---------- */
  await p.goto(BASE + '/#/login', { waitUntil: 'networkidle0' })
  await wait(400)
  await p.keyboard.press('Escape')
  await wait(1300)
  await clearOverlay(p)
  await shot(p, 'ui-01-login')

  /* ---------- 3. 站长后台：首页 ---------- */
  const login = await api('/admin/api/login', { username: 'admin', password: 'admin123' })
  if (!login.token) throw new Error('站长登录失败：' + JSON.stringify(login))

  const inputs = await p.$$('input')
  await inputs[0].type('admin')
  await inputs[1].type('admin123')
  await p.click('button.primary')
  await wait(1800)

  await p.goto(BASE + '/#/', { waitUntil: 'networkidle0' })
  await wait(1200)
  await clearOverlay(p)
  await shot(p, 'ui-02-dashboard', true)

  /* ---------- 4. 站长社区 ---------- */
  await p.goto(BASE + '/#/community', { waitUntil: 'networkidle0' })
  await wait(1400)
  await clearOverlay(p)
  await shot(p, 'ui-03-community')

  /* ---------- 5. 应用列表（含选中态） ---------- */
  await p.goto(BASE + '/#/apps', { waitUntil: 'networkidle0' })
  await wait(1200)
  await clearOverlay(p)
  await shot(p, 'ui-04-apps')

  /* ---------- 6. 平台后台：登录页 ---------- */
  await p.goto(BASE + '/#/platform/login', { waitUntil: 'networkidle0' })
  await wait(3000)
  await clearOverlay(p)
  await shot(p, 'ui-10-platform-login')

  /* ---------- 7. 平台登录（真实表单） ---------- */
  const plogin = await api('/platform/api/login', {
    username: process.env.PLATFORM_USER || 'platform',
    password: process.env.PLATFORM_PASSWORD || 'platform123',
  })
  if (!plogin.token) throw new Error('平台登录失败：' + JSON.stringify(plogin))

  const pin = await p.$$('input')
  await pin[0].type(process.env.PLATFORM_USER || 'platform')
  await pin[1].type(process.env.PLATFORM_PASSWORD || 'platform123')
  const pbtn = await p.$('button.btn.primary')
  if (!pbtn) throw new Error('未找到平台登录按钮')
  await pbtn.click()
  await wait(2500)
  await clearOverlay(p)
  await shot(p, 'ui-10b-platform-after-login')

  /* ---------- 8. 平台后台各页 ---------- */
  const pages = [
    ['platform', 'ui-11-platform-home'],
    ['platform/bosses', 'ui-12-platform-bosses'],
    ['platform/apps', 'ui-13-platform-apps'],
    ['platform/users', 'ui-14-platform-users'],
    ['platform/square', 'ui-15-platform-square'],
    ['platform/logs', 'ui-16-platform-logs'],
    ['platform/admins', 'ui-17-platform-admins'],
    ['platform/me', 'ui-18-platform-me'],
  ]
  for (const [route, name] of pages) {
    await p.goto(`${BASE}/#/${route}`, { waitUntil: 'networkidle0' })
    await wait(1400)
    await clearOverlay(p)
    await shot(p, name, route === 'platform' || route === 'platform/bosses')
  }

  /* ---------- 9. 平台登录态下的站长社区（双身份） ---------- */
  await p.goto(BASE + '/#/platform/square', { waitUntil: 'networkidle0' })
  await wait(1200)
  await clearOverlay(p)
  const post = await p.$('.sq-post-title')
  if (post) {
    await post.click()
    await wait(900)
    await shot(p, 'ui-19-platform-square-detail')
  }

  await b.close()
  console.log('截图完成')
}

main().catch((e) => {
  console.error('截图失败：', e.message)
  process.exit(1)
})
