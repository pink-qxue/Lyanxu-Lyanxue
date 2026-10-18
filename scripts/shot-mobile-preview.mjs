import puppeteer from 'puppeteer-core'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'], defaultViewport: { width: 1480, height: 980, deviceScaleFactor: 2 } })
const p = await b.newPage()
await p.goto('file:///D:/项目/SaaS后台/mobile/preview.html', { waitUntil: 'networkidle0' })
await p.screenshot({ path: 'screenshots/mobile-preview.png', fullPage: true })
console.log('ok')
await b.close()
