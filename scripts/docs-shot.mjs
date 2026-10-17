import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = 'http://127.0.0.1:3210'
const OUT = 'screenshots/docs'
fs.mkdirSync(OUT, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 1440, height: 1000 },
})
const page = await browser.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))

// 登录
await page.goto(BASE + '/#/login', { waitUntil: 'networkidle0' })
const res = await page.evaluate(async () => {
  const r = await fetch('/admin/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'username=admin&password=admin123',
  })
  return r.json()
})
if (res.code !== '1') throw new Error('登录失败: ' + JSON.stringify(res))

// 预置 token + 跳过动画标记，刷新后生效
await page.evaluate((d) => {
  localStorage.setItem('token', d.token)
  localStorage.setItem('lyx.intro.seen.v1', '1')
}, res)
await page.reload({ waitUntil: 'networkidle0' })

const waitNoIntro = async () => {
  await page.waitForFunction(() => !document.querySelector('.ef'), { timeout: 30000 }).catch(() => {})
  await new Promise((r) => setTimeout(r, 800))
}

await page.goto(BASE + '/#/apidocs', { waitUntil: 'networkidle0' })
await waitNoIntro()
await page.screenshot({ path: `${OUT}/1-user.png`, fullPage: true })

// 管理侧
await page.evaluate(() => {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.includes('管理侧'))?.click()
})
await new Promise((r) => setTimeout(r, 500))
await page.screenshot({ path: `${OUT}/2-admin.png`, fullPage: true })

// 调用示例
await page.evaluate(() => {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.includes('调用示例'))?.click()
})
await new Promise((r) => setTimeout(r, 500))
await page.screenshot({ path: `${OUT}/3-sample.png` })

// 我的应用（服务器地址行）
await page.goto(BASE + '/#/apps', { waitUntil: 'networkidle0' })
await waitNoIntro()
await page.screenshot({ path: `${OUT}/4-apps.png` })

console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
