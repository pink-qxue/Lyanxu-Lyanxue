import fs from 'node:fs'
import path from 'node:path'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'

const root = path.resolve(process.argv[2] || 'mobile')
const files = []
function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f)
    const st = fs.statSync(p)
    if (st.isDirectory()) walk(p)
    else if (f.endsWith('.vue')) files.push(p)
  }
}
walk(root)

let bad = 0
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8')
  const id = path.basename(file)
  try {
    const { descriptor, errors } = parse(src, { filename: file })
    if (errors.length) throw new Error(errors.map((e) => e.message).join('; '))
    if (descriptor.scriptSetup || descriptor.script) compileScript(descriptor, { id })
    if (descriptor.template) {
      const t = compileTemplate({ source: descriptor.template.content, filename: file, id, compilerOptions: { mode: 'module' } })
      if (t.errors.length) throw new Error(t.errors.map((e) => e.message || e).join('; '))
    }
    console.log('OK  ', path.relative(root, file))
  } catch (e) {
    bad++
    console.log('FAIL', path.relative(root, file), '→', e.message)
  }
}
console.log(bad ? `\n${bad} 个文件有问题` : `\n全部 ${files.length} 个 .vue 文件编译通过`)
