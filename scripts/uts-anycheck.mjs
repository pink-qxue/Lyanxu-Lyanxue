/** 找出「从索引取值拿到的 any 变量，之后又被点访问」的地方（Kotlin 会报 Unresolved reference） */
import fs from 'node:fs'

const files = []
for (const d of fs.readdirSync('pages')) {
  const dir = 'pages/' + d
  if (fs.statSync(dir).isDirectory()) {
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.uvue')) files.push(dir + '/' + f)
  }
}
for (const f of fs.readdirSync('utils')) if (f.endsWith('.uts')) files.push('utils/' + f)

let total = 0
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  const si = s.indexOf('<script')
  const ei = s.indexOf('</script>')
  const body = si >= 0 ? s.slice(si, ei > 0 ? ei : s.length) : s

  // const x = something['key']   /  const x = toObj(...)['key']
  const decls = [...body.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*[^\n=]*\[[^\]]+\]\s*(?:\r?\n|$)/g)]
  const hits = []
  for (const m of decls) {
    const name = m[1]
    const re = new RegExp('\\b' + name + '\\s*\\.\\s*[A-Za-z_$]', 'g')
    const use = body.match(re)
    if (use) hits.push(name + ' -> ' + use.length + ' 处点访问')
  }
  if (hits.length) {
    total++
    console.log(f.padEnd(30), hits.join(' | '))
  }
}
console.log(total === 0 ? '未发现 any 变量点访问' : '共 ' + total + ' 个文件需人工确认')
