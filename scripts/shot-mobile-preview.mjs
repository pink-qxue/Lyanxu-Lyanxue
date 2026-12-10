import puppeteer from 'puppeteer-core'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'], defaultViewport: { width: 1480, height: 980, deviceScaleFactor: 2 } })
const p = await b.newPage()
await p.goto('file:///D:/项目/SaaS后台/mobile/preview.html', { waitUntil: 'networkidle0' })
// 底部那条黑色提示是 position:fixed，fullPage 截图时会叠在中间两屏上；截图前把它摘掉
await p.evaluate(() => {
  const el = document.querySelector('div[style*="position:fixed"]')
  if (el) el.remove()
})
await p.screenshot({ path: 'screenshots/mobile-preview.png', fullPage: true })
console.log('ok')
await b.close()
