/**
 * 用新内容替换 .uvue 的 <script> 段（模板与样式原样保留）
 *
 * 用法：node scripts/set-script.mjs <目标.uvue> <新script文件>
 * 新 script 文件应包含完整的 <script ...> ... </script> 块。
 */
import fs from 'node:fs'

const [, , target, src] = process.argv
if (!target || !src) {
  console.error('用法: node scripts/set-script.mjs <目标.uvue> <新script文件>')
  process.exit(1)
}

const page = fs.readFileSync(target, 'utf8')
const script = fs.readFileSync(src, 'utf8').trim()

const m = /<script[\s\S]*?<\/script>/.exec(page)
if (!m) {
  console.error('目标文件里没有 <script> 段')
  process.exit(1)
}

const crlf = page.includes('\r\n')
const next = page.slice(0, m.index) + (crlf ? script.replace(/\n/g, '\r\n') : script) + page.slice(m.index + m[0].length)
fs.writeFileSync(target, next)
console.log('replaced script in', target, '| script lines:', script.split('\n').length)
