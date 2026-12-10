/** 扫描 mobile-x 脚本段里残留的 JS 写法（Android/Kotlin 编译不过的那几类） */
import fs from 'node:fs'

const files = []
for (const d of fs.readdirSync('pages')) {
  const dir = 'pages/' + d
  if (fs.statSync(dir).isDirectory()) {
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.uvue')) files.push(dir + '/' + f)
  }
}
for (const f of fs.readdirSync('utils')) if (f.endsWith('.uts')) files.push('utils/' + f)
for (const f of fs.readdirSync('components')) if (f.endsWith('.uvue')) files.push('components/' + f)

const pats = [
  [/\bNumber\s*\(/, 'Number()'],
  [/\bString\s*\(/, 'String()'],
  [/success:\s*async/, 'success:async'],
  [/\bonShow\(\s*[A-Za-z_$][\w$]*\s*\)/, 'onShow(fn)'],
  [/\bonLoad\(\s*[A-Za-z_$][\w$]*\s*\)/, 'onLoad(fn)'],
  [/\bonPullDownRefresh\(\s*async/, 'pullDown(async'],
  [/\bonReachBottom\(\s*[A-Za-z_$][\w$]*\s*\)/, 'onReachBottom(fn)'],
  [/\.slice\(\s*-/, 'slice负数'],
  [/\bObject\.(assign|keys)\s*\(/, 'Object.assign/keys'],
  [/\[\s*\.\.\./, '数组展开'],
  [/\bif\s*\(\s*![A-Za-z_$][\w$]*\.value\s*\)/, 'if(!x.value)'],
  [/\.includes\s*\(/, '.includes'],
  [/\bparseInt\s*\(/, 'parseInt()'],
  [/\.toFixed\s*\(/, 'toFixed'],
  [/JSON\.stringify\([^)]*\)\s*as\s+UTSJSONObject/, 'stringify as'],
]

let bad = 0
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  const si = s.indexOf('<script')
  const ei = s.indexOf('</script>')
  const body = si >= 0 ? s.slice(si, ei > 0 ? ei : s.length) : s
  const hits = []
  for (const [re, name] of pats) {
    const m = body.match(new RegExp(re.source, 'g'))
    if (m) hits.push(name + '×' + m.length)
  }
  if (hits.length) {
    bad++
    console.log(f.padEnd(32), hits.join('  '))
  }
}
console.log(bad === 0 ? '脚本段无残留 JS 写法' : '共 ' + bad + ' 个文件需复查')
