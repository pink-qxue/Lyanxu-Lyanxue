import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const BASE = process.env.BASE || 'http://127.0.0.1:3210'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const OUT = 'screenshots'
fs.mkdirSync(OUT, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
  defaultViewport: { width: 1440, height: 900 },
})

const page = await browser.newPage()
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))

// 1. 登录页
await page.goto(BASE + '/#/login', { waitUntil: 'networkidle0' })

// 等开场动画结束（首次 15s / 再次 2.6s，均可跳过）
await page.evaluate(() => {
  const b = document.querySelector('.ef .skip')
  if (b) b.click()
})
await page.waitForFunction(() => !document.querySelector('.ef'), { timeout: 10000 })

await page.screenshot({ path: `${OUT}/01-login.png` })

// 2. 真实登录（点表单里的提交按钮，不是上面的 tab）
await page.type('input[autocomplete="username"]', 'admin')
await page.type('input[type="password"]', 'admin123')
await page.click('form .btn.primary')
await new Promise((r) => setTimeout(r, 1800))
await page.screenshot({ path: `${OUT}/02-dashboard.png` })
const hash1 = page.url()

const routes = [
  ['#/users', '03-users'],
  ['#/redeem', '04-redeem'],
  ['#/shop', '05-shop'],
  ['#/content', '06-content'],
  ['#/sources', '07-sources'],
  ['#/feedback', '08-feedback'],
  ['#/apps', '09-apps'],
  ['#/settings', '10-settings'],
  ['#/apidocs', '11-apidocs'],
]

for (const [hash, name] of routes) {
  await page.goto(BASE + '/' + hash, { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 500))
  await page.screenshot({ path: `${OUT}/${name}.png` })
}

// 3. 页面里抓一些文字，确认数据真的渲染了
await page.goto(BASE + '/#/users', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 600))
const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 400))

console.log('当前地址:', hash1)
console.log('用户页文本片段:\n' + bodyText)
console.log('\n控制台错误:', errors.length ? errors : '无')

await browser.close()
