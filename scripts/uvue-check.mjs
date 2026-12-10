// uvue 静态校验：脚本用 esbuild 按 TS 解析（UTS 语法基本一致），模板检查标签配对与风险写法
import fs from 'node:fs'
import path from 'node:path'
import { transform } from 'esbuild'

function walk(d, o = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    e.isDirectory() ? walk(p, o) : o.push(p)
  }
  return o
}

function tagBalance(tpl) {
  const stack = []
  let bad = 0
  let i = 0
  while (i < tpl.length) {
    const lt = tpl.indexOf('<', i)
    if (lt < 0) break
    if (tpl.startsWith('<!--', lt)) {
      i = tpl.indexOf('-->', lt) + 3
      continue
    }
    let j = lt + 1
    let q = null
    for (; j < tpl.length; j++) {
      const c = tpl[j]
      if (q) {
        if (c === q) q = null
        continue
      }
      if (c === '"' || c === "'") {
        q = c
        continue
      }
      if (c === '>') break
    }
    const raw = tpl.slice(lt, j + 1)
    const close = raw.startsWith('</')
    const self = /\/>$/.test(raw)
    const tag = (raw.match(/^<\/?\s*([a-zA-Z][\w-]*)/) || [])[1]
    if (!tag) {
      i = j + 1
      continue
    }
    if (close) {
      const top = stack.pop()
      if (top !== tag) {
        console.log(`  标签不匹配: </${tag}> 对应 <${top}>`)
        bad++
      }
    } else if (!self) stack.push(tag)
    i = j + 1
  }
  if (stack.length) {
    console.log('  未闭合:', stack.join(' > '))
    bad++
  }
  return bad
}

const RISKY = [
  [/v-model\.(trim|number|lazy)/, 'v-model 修饰符'],
  [/\.padStart\(/, 'padStart'],
  [/\bmanifest\.json/, 'manifest.json 导入'],
  [/saveAuth\(\{/, 'saveAuth 对象参数'],
  [/savePlatformAuth\(\{/, 'savePlatformAuth 对象参数'],
  [/\bwindow\./, 'window（仅 #ifdef H5 可用）'],
  [/BigInt|structuredClone/, '不支持的全局方法'],
]

const files = walk('mobile-x').filter((f) => f.endsWith('.uvue'))
let scriptErr = 0
let tplErr = 0
const risky = []

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8')
  const tplM = src.match(/<template>([\s\S]*)<\/template>/)
  const scriptM = src.match(/<script[^>]*>([\s\S]*?)<\/script>/)
  const styleM = src.match(/<style[^>]*>([\s\S]*?)<\/style>/)

  if (tplM) {
    const before = tplErr
    const n = tagBalance(tplM[1])
    if (n > 0) console.log(`模板 ${f}`)
    tplErr += n
  }
  if (scriptM) {
    try {
      await transform(scriptM[1], { loader: 'ts', target: 'es2020', logLevel: 'silent' })
    } catch (e) {
      scriptErr++
      const msg = (e.errors || []).map((x) => `${x.text} @${x.location?.line}`).join('; ')
      console.log(`脚本 ${f}: ${msg}`)
    }
  }
  if (styleM) {
    const s = styleM[1]
    const open = (s.match(/{/g) || []).length
    const close = (s.match(/}/g) || []).length
    if (open !== close) {
      console.log(`样式花括号不平衡 ${f}: ${open} vs ${close}`)
      scriptErr++
    }
  }
  RISKY.forEach(([re, name]) => {
    const m = src.match(re)
    if (m) risky.push(`${name}\t${f}`)
  })
}

console.log('---')
console.log(`页面/组件 ${files.length} 个 | 脚本错误 ${scriptErr} | 模板错误 ${tplErr}`)
if (risky.length) {
  console.log('风险写法:')
  console.log([...new Set(risky)].join('\n'))
}
