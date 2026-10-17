import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const OUT = 'screenshots/intro'
fs.mkdirSync(OUT, { recursive: true })

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const exe = fs.existsSync(CHROME) ? CHROME : EDGE
const BASE = 'http://127.0.0.1:3210'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: exe,
  headless: 'new',
  args: ['--no-sandbox', '--force-device-scale-factor=1'],
  defaultViewport: { width: 1440, height: 900 },
})

// ---------- 首次进入：完整版 ----------
const page = await browser.newPage()
await page.goto(BASE, { waitUntil: 'domcontentloaded' })
await page.evaluate(() => localStorage.removeItem('lyx.intro.seen.v1'))
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const t0 = Date.now()
await page.reload({ waitUntil: 'domcontentloaded' })

const marks = [
  [1600, '1-1.6s'],
  [3400, '2-3.4s'],
  [5600, '3-5.6s'],
  [8200, '4-8.2s'],
  [11400, '5-11.4s'],
  [14100, '6-14.1s'],
]
for (const [at, name] of marks) {
  const wait = at - (Date.now() - t0)
  if (wait > 0) await sleep(wait)
  await page.screenshot({ path: `${OUT}/${name}.png` })
}

// 自动结束，应回到页面
await sleep(2600)
const seen = await page.evaluate(() => localStorage.getItem('lyx.intro.seen.v1'))
const introGone = await page.evaluate(() => !document.querySelector('.ef'))
await page.screenshot({ path: `${OUT}/7-after.png` })

// ---------- 再次进入：精简版 ----------
const t1 = Date.now()
await page.reload({ waitUntil: 'domcontentloaded' })
for (const [at, name] of [[700, '8-short-0.7s'], [1700, '9-short-1.7s']]) {
  const wait = at - (Date.now() - t1)
  if (wait > 0) await sleep(wait)
  await page.screenshot({ path: `${OUT}/${name}.png` })
}
await sleep(1600)
const shortGone = await page.evaluate(() => !document.querySelector('.ef'))

// ---------- 跳过按钮 ----------
const page2 = await browser.newPage()
await page2.setViewport({ width: 1440, height: 900 })
await page2.goto(BASE, { waitUntil: 'domcontentloaded' })
await page2.evaluate(() => localStorage.removeItem('lyx.intro.seen.v1'))
await page2.reload({ waitUntil: 'domcontentloaded' })
await sleep(1200)
const skipBox = await page2.evaluate(() => {
  const b = document.querySelector('.ef .skip')
  if (!b) return null
  const r = b.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
})
if (skipBox) {
  const tSkip = Date.now()
  await page2.mouse.click(skipBox.x, skipBox.y)
  await sleep(900)
  const gone = await page2.evaluate(() => !document.querySelector('.ef'))
  console.log(`跳过生效: ${gone}  用时 ${Date.now() - tSkip}ms`)
} else {
  console.log('跳过按钮未找到')
}

await browser.close()

console.log('首次标记写入:', seen)
console.log('完整版结束后动画已移除:', introGone)
console.log('精简版自动结束:', shortGone)
console.log('控制台错误:', errors.length ? errors : '无')
console.log('截图目录:', OUT)
