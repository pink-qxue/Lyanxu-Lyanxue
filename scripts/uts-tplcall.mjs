// 扫描 .uvue 模板中调用了「从其它模块导入的函数」的位置
// Android Kotlin 编译器不支持跨模块函数在模板中被调用（invoke 错误）
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd().includes('mobile-x') ? process.cwd() : path.join(process.cwd(), 'mobile-x')
const files = []
for (const d of ['pages', 'components']) {
  const dir = path.join(root, d)
  if (!fs.existsSync(dir)) continue
  for (const f of fs.readdirSync(dir, { recursive: true })) {
    if (String(f).endsWith('.uvue')) files.push(path.join(dir, String(f)))
  }
}

let total = 0
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  const ti = s.indexOf('<template>')
  const si = s.indexOf('<script')
  const tpl = si > 0 ? s.slice(ti, si) : s
  const script = si >= 0 ? s.slice(si) : ''

  // 本文件声明的函数名
  const localFns = new Set()
  for (const m of script.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)) localFns.add(m[1])
  // 导入的绑定（跨模块）
  const imported = new Set()
  for (const m of script.matchAll(/import\s*\{([^}]+)\}\s*from/g)) {
    for (const n of m[1].split(',')) {
      const name = n.trim().split(/\s+as\s+/).pop()?.trim()
      if (name) imported.add(name)
    }
  }

  const hits = []
  // 模板中 name( 调用（排除 v-if/v-for/ :class 等指令关键词之后的纯标识判断——只要 name 属于 imported 就报）
  for (const m of tpl.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) {
    const name = m[1]
    if (['if', 'for', 'in', 'typeof', 'Math'].includes(name)) continue
    if (imported.has(name)) {
      const line = tpl.slice(0, m.index).split('\n').length
      hits.push(`L${line} ${name}()`)
    }
  }
  if (hits.length) {
    total += hits.length
    console.log(path.relative(root, f).padEnd(34), hits.join('  '))
  }
}
console.log(total ? `\n共 ${total} 处模板调用导入函数（Android 会报 invoke 错）` : 'OK：无模板调用导入函数')
