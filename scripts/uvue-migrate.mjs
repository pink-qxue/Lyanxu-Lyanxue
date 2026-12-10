// 把 mobile/ 的 uni-app(Vue3) 工程机械迁移成 mobile-x/ 的 uni-app x(uvue) 工程。
// 只做「一定会变」的部分：CSS 变量/伪元素/动画/渐变/不支持的选择器，模板 svg 与纯文本包裹，脚本 .js→.uts。
// 业务逻辑一行不动，交给 HBuilderX 编译后再逐条修类型。
import fs from 'node:fs'
import path from 'node:path'

const SRC = 'mobile'
const OUT = 'mobile-x'

/* ------------------------------------------------------------------ *
 * 设计令牌 → 字面量（uvue 不支持 css 变量）
 * ------------------------------------------------------------------ */
const TOKENS = {
  '--paper': '#ecece7',
  '--paper-2': '#f4f4ef',
  '--paper-3': '#e4e5df',
  '--ink': '#14160f',
  '--ink-2': '#3a3d33',
  '--muted': '#6b6f62',
  '--faint': '#9a9e90',
  '--line': 'rgba(20, 22, 15, 0.22)',
  '--line-2': 'rgba(20, 22, 15, 0.12)',
  '--line-3': 'rgba(20, 22, 15, 0.06)',
  '--sig': '#e8450f',
  '--sig-soft': 'rgba(232, 69, 15, 0.1)',
  '--sig-line': 'rgba(232, 69, 15, 0.4)',
  '--ok': '#2f6b3f',
  '--warn': '#8a5a00',
  '--bad': '#a51f1f',
  '--vi': '#4b3f8f',
  '--ok-soft': 'rgba(47, 107, 63, 0.1)',
  '--warn-soft': 'rgba(138, 90, 0, 0.1)',
  '--mono': "'SF Mono', Menlo, Consolas, monospace",
  '--sans': "-apple-system, 'PingFang SC', 'Helvetica Neue', sans-serif",
  // 旧别名
  '--bg': '#ecece7',
  '--panel': '#f4f4ef',
  '--text': '#14160f',
  '--accent': '#e8450f',
  '--accent-soft': 'rgba(232, 69, 15, 0.1)',
  '--danger': '#a51f1f',
  '--green': '#2f6b3f',
  '--radius': '0',
  '--shadow': 'none',
  '--line-soft': 'rgba(20, 22, 15, 0.1)',
}

// uvue 上没有的属性，写了会报错或无效
const DROP_PROPS = new Set([
  'box-shadow',
  'text-shadow',
  'filter',
  'backdrop-filter',
  'animation',
  'animation-name',
  'animation-duration',
  'animation-delay',
  'animation-timing-function',
  'animation-iteration-count',
  'animation-fill-mode',
  'animation-direction',
  'transition',
  'transition-property',
  'transition-duration',
  'transition-delay',
  'transition-timing-function',
  'content',
  'gap',
  'row-gap',
  'column-gap',
  'resize',
  'cursor',
  'user-select',
  'outline',
  'outline-offset',
  'text-transform',
  'font-variant-numeric',
  'list-style',
])

const BAD_SELECTOR = /::|:(active|hover|focus|focus-within|first-child|last-child|nth-child|nth-of-type|first-of-type|visited|checked|disabled|before|after)/

/* ------------------------------------------------------------------ *
 * CSS 处理
 * ------------------------------------------------------------------ */
function splitDecls(body) {
  const out = []
  let depth = 0
  let cur = ''
  for (const ch of body) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ';' && depth === 0) {
      out.push(cur)
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.trim()) out.push(cur)
  return out
}

function resolveVars(value, vars) {
  let v = value
  for (let i = 0; i < 8 && v.includes('var('); i++) {
    v = v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (m, name, fb) => {
      if (vars[name] != null) return vars[name]
      if (fb != null) return fb.trim()
      return '\u0000UNRESOLVED\u0000'
    })
  }
  return v
}

function handleDecls(body, vars) {
  const kept = []
  for (const raw of splitDecls(body)) {
    const decl = raw.trim()
    if (!decl) continue
    const idx = decl.indexOf(':')
    if (idx < 0) continue
    const prop = decl.slice(0, idx).trim().toLowerCase()
    let value = decl.slice(idx + 1).trim()

    if (DROP_PROPS.has(prop)) continue
    if (value.includes('linear-gradient(') || value.includes('radial-gradient(')) continue
    if (value.includes('calc(')) continue
    // -webkit- 前缀一律去掉（uvue 不认）
    if (prop.startsWith('-webkit-')) continue

    if (value.includes('var(')) {
      value = resolveVars(value, vars)
      if (value.includes('\u0000UNRESOLVED\u0000')) continue
    }

    // hover-class 已接管点击态，:active 规则会被整条丢掉，这里无需处理
    kept.push(`  ${prop}: ${value};`)
  }
  // uvue 的默认主轴是 column，写了 display:flex 却没声明方向的，一律显式补 row
  const hasFlex = kept.some((d) => /^\s*display:\s*flex/.test(d))
  const hasDir = kept.some((d) => /^\s*flex-direction:/.test(d))
  if (hasFlex && !hasDir) kept.splice(kept.findIndex((d) => /^\s*display:\s*flex/.test(d)) + 1, 0, '  flex-direction: row;')
  return kept.join('\n')
}

function handleRule(selector, body, vars) {
  if (selector.startsWith('@')) {
    if (selector.startsWith('@font-face') || selector.startsWith('@import')) {
      return `${selector} {${body}}`
    }
    return '' // @keyframes / @media 一律丢
  }

  const parts = selector.split(',').map((s) => s.trim()).filter(Boolean)
  const ok = parts.filter((s) => {
    if (BAD_SELECTOR.test(s)) return false
    if (s === '*' || s === 'page') return true
    // 必须含类选择器；纯标签/id/属性选择器在 App 端不支持
    if (!s.includes('.')) return false
    return true
  })
  if (!ok.length) return ''

  const decls = handleDecls(body, vars)
  if (!decls.trim()) return ''
  return `${ok.join(', ')} {\n${decls}\n}`
}

function stripCss(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  // 先收集本文件里的局部变量（Intro 之类自带一份）
  const vars = { ...TOKENS }
  const varDef = /(--[\w-]+)\s*:\s*([^;]+);/g
  let m
  while ((m = varDef.exec(clean))) {
    if (!vars[m[1]]) vars[m[1]] = m[2].trim()
  }

  const out = []
  let buf = ''
  let i = 0
  while (i < clean.length) {
    const ch = clean[i]
    if (ch === '{') {
      let depth = 0
      let j = i
      for (; j < clean.length; j++) {
        if (clean[j] === '{') depth++
        else if (clean[j] === '}') {
          depth--
          if (depth === 0) break
        }
      }
      const selector = buf.trim()
      const body = clean.slice(i + 1, j)
      buf = ''
      const rule = handleRule(selector, body, vars)
      if (rule) out.push(rule)
      i = j + 1
      continue
    }
    buf += ch
    i++
  }
  // page 变量声明块已随规则处理，剩下的散落变量声明行清掉
  return out
    .join('\n\n')
    .split('\n')
    .filter((ln) => !/^\s*--[\w-]+\s*:/.test(ln))
    .join('\n')
}

/* ------------------------------------------------------------------ *
 * 模板处理
 * ------------------------------------------------------------------ */
function scanTags(tpl) {
  // 返回 token 列表：{type:'open'|'close'|'text'|'comment', raw, tag, selfClose}
  const tokens = []
  let i = 0
  while (i < tpl.length) {
    const lt = tpl.indexOf('<', i)
    if (lt < 0) {
      tokens.push({ type: 'text', raw: tpl.slice(i) })
      break
    }
    if (lt > i) tokens.push({ type: 'text', raw: tpl.slice(i, lt) })
    if (tpl.startsWith('<!--', lt)) {
      const end = tpl.indexOf('-->', lt)
      tokens.push({ type: 'comment', raw: tpl.slice(lt, end + 3) })
      i = end + 3
      continue
    }
    // 找标签结尾，跳过引号内的 >
    let j = lt + 1
    let quote = null
    for (; j < tpl.length; j++) {
      const c = tpl[j]
      if (quote) {
        if (c === quote) quote = null
        continue
      }
      if (c === '"' || c === "'") {
        quote = c
        continue
      }
      if (c === '>') break
    }
    const raw = tpl.slice(lt, j + 1)
    const close = raw.startsWith('</')
    const selfClose = /\/>$/.test(raw) || raw === '<br>'
    const tag = (raw.match(/^<\/?\s*([a-zA-Z][\w-]*)/) || [])[1] || ''
    tokens.push({ type: close ? 'close' : 'open', raw, tag, selfClose })
    i = j + 1
  }
  return tokens
}

const TEXT_HOSTS = new Set(['text', 'button', 'script', 'style'])

function buildTree(tokens) {
  const root = { type: 'root', children: [] }
  const stack = [root]
  for (const t of tokens) {
    const parent = stack[stack.length - 1]
    if (t.type === 'open') {
      const node = { ...t, children: [] }
      parent.children.push(node)
      if (!t.selfClose) stack.push(node)
      continue
    }
    if (t.type === 'close') {
      // 容错：弹到匹配的标签
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k].tag === t.tag) {
          stack.length = k
          break
        }
      }
      continue
    }
    parent.children.push(t)
  }
  return root
}

function withHover(node) {
  if (node.type !== 'open') return node.raw
  if (node.selfClose) return node.raw
  return node.raw
}

function serialize(node, parentTag) {
  if (node.type === 'text') {
    const txt = node.raw
    if (!txt.trim()) return txt
    if (TEXT_HOSTS.has(parentTag)) return txt
    return `<text>${txt}</text>`
  }
  if (node.type === 'comment') return node.raw
  if (node.type === 'root') return node.children.map((c) => serialize(c, 'root')).join('')

  // svg 整个子树丢掉
  if (node.tag === 'svg') return ''
  if (node.tag === 'page-meta') return ''
  if (node.tag === 'b') {
    const inner = node.children.map((c) => serialize(c, 'text')).join('')
    return `<text class="b">${inner}</text>`
  }

  let open = node.raw
  // 可点元素补 hover-class（App 端 :active 无效）
  if ((node.tag === 'view' || node.tag === 'text') && /@(click|tap)\b/.test(open) && !/hover-class/.test(open)) {
    open = open.replace(/\s*\/?>$/, (m) => ` hover-class="hov"${m}`)
  }
  if (node.selfClose) return open
  const inner = node.children.map((c) => serialize(c, node.tag)).join('')
  return `${open}${inner}</${node.tag}>`
}

function stripTemplate(tpl) {
  const tree = buildTree(scanTags(tpl))
  let out = serialize(tree, 'root')
  // 内联 style 里的 css 变量换成字面量
  out = out.replace(/var\(\s*(--[\w-]+)\s*\)/g, (m, name) => TOKENS[name] || m)
  // 内联 gap 在 uvue 无效，直接摘掉，省得看着像生效了
  out = out.replace(/style="([^"]*)"/g, (m, css) => {
    const cleaned = css
      .replace(/(^|;)\s*gap\s*:\s*[^;]+/g, '$1')
      .replace(/;\s*;/g, ';')
      .replace(/^;|;\s*$/g, '')
      .trim()
    return cleaned ? `style="${cleaned}"` : ''
  })
  return out
}

/* ------------------------------------------------------------------ *
 * 脚本处理
 * ------------------------------------------------------------------ */
function stripScript(js) {
  let s = js
  // vue 的 API 在 uvue 里是全局的，不能再 import
  s = s.replace(/^\s*import\s*\{[^}]*\}\s*from\s*['"]vue['"]\s*;?\s*$/gm, '')
  // 模块后缀统一成 uts
  s = s.replace(/(from\s*['"][^'"]+)\.js(['"])/g, '$1.uts$2')
  s = s.replace(/(import\s*\(\s*['"][^'"]+)\.js(['"]\s*\))/g, '$1.uts$2')
  // 反射式空数组/对象，给个宽类型，避免 uts 推断成 Array<null>
  s = s.replace(/\bref\(\[\]\)/g, 'ref<Array<any>>([])')
  s = s.replace(/\bref\(\{\}\)/g, 'ref<UTSJSONObject>({} as UTSJSONObject)')
  // 脚本里拼出来的颜色字符串
  s = s.replace(/'var\((--[\w-]+)\)'/g, (m, n) => `'${TOKENS[n] || '#14160f'}'`)
  s = s.replace(/"var\((--[\w-]+)\)"/g, (m, n) => `"${TOKENS[n] || '#14160f'}"`)
  return s.replace(/\n{3,}/g, '\n\n')
}

/* ------------------------------------------------------------------ *
 * 单文件迁移
 * ------------------------------------------------------------------ */
function migrateSFC(code) {
  const tplM = code.match(/<template>([\s\S]*)<\/template>/)
  const styleM = code.match(/<style[^>]*>([\s\S]*?)<\/style>/)
  const scriptM = code.match(/<script[^>]*>([\s\S]*?)<\/script>/)

  const parts = []
  if (tplM) parts.push('<template>' + stripTemplate(tplM[1]) + '</template>')
  if (scriptM) parts.push('<script setup lang="uts">' + stripScript(scriptM[1]) + '</script>')
  if (styleM) {
    const css = stripCss(styleM[1]).trim()
    if (css) parts.push('<style>\n' + css + '\n</style>')
  }
  return parts.join('\n\n') + '\n'
}

/* ------------------------------------------------------------------ *
 * 跑
 * ------------------------------------------------------------------ */
const report = []
function walk(dir, rel = '') {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) {
      walk(p, r)
      continue
    }
    if (!e.name.endsWith('.vue')) continue
    if (e.name === 'Intro.vue' || e.name === 'NavRail.vue') {
      report.push(`跳过（手写）: ${r}`)
      continue
    }
    const code = fs.readFileSync(p, 'utf8')
    const outCode = migrateSFC(code)
    const outPath = path.join(OUT, r.replace(/\.vue$/, '.uvue'))
    fs.mkdirSync(path.dirname(outPath), { recursive: true })
    fs.writeFileSync(outPath, outCode, 'utf8')
    report.push(`转换: ${r} → ${path.relative(OUT, outPath).replace(/\\/g, '/')}`)
  }
}

walk(SRC)
// utils / config 的 js → uts（先机械改名，语义手改）
for (const f of fs.readdirSync(path.join(SRC, 'utils'))) {
  if (!f.endsWith('.js')) continue
  const code = fs.readFileSync(path.join(SRC, 'utils', f), 'utf8')
  const outPath = path.join(OUT, 'utils', f.replace(/\.js$/, '.uts'))
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, code, 'utf8')
}
console.log(report.join('\n'))
