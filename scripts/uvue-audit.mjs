// 审计 mobile-x 里 uvue 不支持的东西，迁移后必须清零
import fs from 'node:fs'
import path from 'node:path'

function walk(d, o = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    e.isDirectory() ? walk(p, o) : o.push(p)
  }
  return o
}

const files = walk('mobile-x').filter((f) => /\.(uvue|uts)$/.test(f))
const checks = [
  [/var\(--/, 'css 变量'],
  [/::(before|after)/, '伪元素'],
  [/@keyframes/, '关键帧'],
  [/@media/, '@media'],
  [/linear-gradient|radial-gradient/, '渐变'],
  [/calc\(/, 'calc()'],
  [/:active\b/, ':active 伪类'],
  [/from ['"]vue['"]/, 'vue import'],
  [/\.js['"]/, 'js 导入'],
  [/<svg/i, 'svg 标签'],
  [/display:\s*grid/, 'grid 布局'],
  [/(^|\s)gap\s*:/m, 'gap 属性'],
  [/text-transform/, 'text-transform'],
  [/box-shadow/, 'box-shadow'],
  [/\btransition\s*:/, 'transition'],
  [/<b>/, '<b> 标签'],
  [/<page-meta/, 'page-meta'],
  [/\bwindow\./, 'window'],
  [/\bdocument\./, 'document'],
]

const hits = []
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  for (const [re, name] of checks) {
    const lines = s.split('\n')
    lines.forEach((ln, i) => {
      if (re.test(ln)) hits.push(`${name}\t${f}:${i + 1}\t${ln.trim().slice(0, 90)}`)
    })
  }
}

// 标签选择器规则：形如 `view {` / `input, textarea {` 出现在 style 块里
for (const f of files.filter((x) => x.endsWith('.uvue'))) {
  const s = fs.readFileSync(f, 'utf8')
  const styleM = s.match(/<style[^>]*>([\s\S]*?)<\/style>/)
  if (!styleM) continue
  const lines = styleM[1].split('\n')
  lines.forEach((ln, i) => {
    const t = ln.trim()
    if (!t.endsWith('{')) return
    if (t.startsWith('@')) return
    const sel = t.slice(0, -1)
    if (/^\s*(view|text|input|textarea|button|scroll-view|picker|image)\b/.test(sel)) {
      hits.push(`标签选择器\t${f}:style+${i + 1}\t${t}`)
    }
  })
}

if (hits.length) {
  console.log(hits.join('\n'))
  console.log(`\n共 ${hits.length} 处`)
} else {
  console.log('审计通过：无 uvue 不支持的写法')
}
console.log(`扫描文件 ${files.length} 个`)
