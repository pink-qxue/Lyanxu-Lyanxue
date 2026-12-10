/**
 * uvue → vue 反向迁移：mobile-x（uni-app x / UTS）→ mobile（uni-app Vue3）
 *
 * 用法：node scripts/uvue-to-vue.mjs
 * 源：mobile-x 下的 pages 与 components（.uvue）
 * 目标：mobile 下的同名 .vue
 * 跳过：launch（mobile 版保留 keyframes 开场动画）、Intro（同上）
 *
 * 转换规则（UTS → JS）：
 *  1. <script setup lang="uts"> → <script setup>
 *  2. import 路径 .uts → .js
 *  3. type/interface 声明块删除，使用点注解一并清除
 *  4. 泛型调用 ref<X>( ) / new Promise<X>( ) → 去泛型
 *  5. 函数返回类型 ): Xxx { / ): Xxx => → ) { / ) =>
 *  6. 变量/参数注解 : Type → 删除
 *  7. as Type 强转 → 删除（不动 import 别名）
 *  8. template/style 原样复制
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'mobile-x')
const DST = path.join(ROOT, 'mobile')

// type 基础词表 + 万能大驼峰（声明过的类型名动态收集）
const BASE_TYPES = [
  'string', 'number', 'boolean', 'any', 'null', 'void', 'never', 'unknown',
  'UTSJSONObject', 'UTSArray', 'UTSPromise', 'Map', 'Set', 'RegExp', 'Date',
  'Array', 'Promise', 'ReqError', 'UniInputEvent', 'OnLoadOptions',
  'SetNavigationBarColorOptions', 'UniPickerChangeEvent', 'VipAction',
  'DocGroup', 'DocRule', 'DocSample', 'DocPit',
]

function collectTypeNames(src) {
  const names = new Set(BASE_TYPES)
  for (const m of src.matchAll(/^\s*(?:export\s+)?(?:type|interface)\s+([A-Za-z0-9_]+)/gm)) names.add(m[1])
  return names
}

function convScript(s, typeNames) {
  // 1/2. lang 与 import
  s = s.replace('<script setup lang="uts">', '<script setup>')
  s = s.replace(/\.uts'/g, ".js'")
  s = s.replace(/\.uvue'/g, ".vue'")
  // 3. type/interface 声明块删除（多行 { ... } 到行首 }）
  s = s.replace(/^\s*(?:export\s+)?type\s+\w+\s*=\s*\{[\s\S]*?^\}\s*$/gm, '')
  s = s.replace(/^\s*(?:export\s+)?interface\s+\w+\s*\{[\s\S]*?^\}\s*$/gm, '')
  // 4. 泛型调用去泛型
  s = s.replace(/\b(ref|reactive|computed|shallowRef)<(?:[^()<>=]|<[^()<>=]*>)*>\(/g, '$1(')
  s = s.replace(/\bnew\s+Promise<[^<>]*>\(/g, 'new Promise(')
  s = s.replace(/\bnew\s+(?:Map|Set|RegExp)<[^<>]*>\(/g, (m) => m.replace(/<[^<>]*>/, ''))
  // 7. as 强转（词表限定，不会误伤 import 别名）
  const typeAlt = [...typeNames].sort((a, b) => b.length - a.length).join('|')
  const tExpr = `(?:Array<[^<>]*(?:<[^<>]*>)?[^<>]*>|${typeAlt})`
  const castRe = new RegExp(`\\s+as\\s+${tExpr}(?:\\s*\\|\\s*(?:null|${typeAlt}))*`, 'g')
  s = s.replace(castRe, '')
  // 5. 函数返回类型
  s = s.replace(/\)\s*:\s*[A-Za-z][A-Za-z0-9_<>,\s|]*?\s*\{/g, ') {')
  s = s.replace(/\)\s*:\s*[A-Za-z][A-Za-z0-9_<>,\s|]*?\s*=>/g, ') =>')
  // 6. 变量/参数注解
  const annRe = new RegExp(`:\\s*${tExpr}(?:\\s*\\|\\s*(?:null|${typeAlt}))*(?=\\s*[\\),=\\n])`, 'g')
  s = s.replace(annRe, '')
  // 兜底：`(x: Type)` 形式后跟 `)` 的
  const annRe2 = new RegExp(`:\\s*${tExpr}(?:\\s*\\|\\s*(?:null|${typeAlt}))*(?=\\s*\\))`, 'g')
  s = s.replace(annRe2, '')
  // 8. 补 vue 导入：.uvue 自动注入 ref/computed 等，Vue3 script setup 必须显式导入
  const VUE_APIS = ['ref', 'reactive', 'computed', 'watch', 'watchEffect', 'nextTick',
    'onMounted', 'onBeforeUnmount', 'onUnmounted', 'provide', 'inject']
  if (!/import [^;\n]*from 'vue'/.test(s)) {
    const need = VUE_APIS.filter((a) => new RegExp(`\\b${a}\\(`).test(s))
    if (need.length) {
      const imp = `import { ${need.join(', ')} } from 'vue'\n`
      if (/^import /m.test(s)) s = s.replace(/^import /m, imp + 'import ')
      else s = s.replace(/(<script setup[^>]*>\n)/, `$1\n${imp}`)
    }
  }
  return s
}

function convertFile(rel) {
  const srcPath = path.join(SRC, rel)
  const dstPath = path.join(DST, rel.replace(/\.uvue$/, '.vue'))
  let s = fs.readFileSync(srcPath, 'utf8')
  const typeNames = collectTypeNames(s)
  const si = s.indexOf('<script')
  const se = s.indexOf('</script>')
  if (si < 0 || se < 0) { console.log('SKIP(无script)', rel); return }
  const script = convScript(s.slice(si, se + 9), typeNames)
  const out = s.slice(0, si) + script + s.slice(se + 9)
  fs.mkdirSync(path.dirname(dstPath), { recursive: true })
  fs.writeFileSync(dstPath, out)
  console.log('OK  ', rel, '→', path.relative(ROOT, dstPath))
}

function walk(dir, cb) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f)
    if (fs.statSync(p).isDirectory()) walk(p, cb)
    else cb(p)
  }
}

const SKIP = new Set(['pages/launch/launch.uvue'])

// 页面
walk(path.join(SRC, 'pages'), (p) => {
  if (!p.endsWith('.uvue')) return
  const rel = path.relative(SRC, p).replace(/\\/g, '/')
  if (SKIP.has(rel)) { console.log('SKIP', rel); return }
  convertFile(rel)
})
// 组件：只搬 NavRail（Intro/PfPage/PfShell 保留 mobile 版）
convertFile('components/NavRail.uvue')
console.log('\n完成')
