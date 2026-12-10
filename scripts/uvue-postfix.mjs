// 转换后的机械修补，可重复执行：保证「重新生成 → 跑这个」就能回到可用状态
import fs from 'node:fs'
import path from 'node:path'

function walk(d, o = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    e.isDirectory() ? walk(p, o) : o.push(p)
  }
  return o
}

const files = walk('mobile-x').filter((f) => f.endsWith('.uvue'))
let touched = 0

function typedParams(params) {
  return params
    .split(',')
    .map((p) => {
      const t = p.trim()
      if (!t || t.includes(':')) return p
      const eq = t.indexOf('=')
      if (eq > 0) {
        const name = t.slice(0, eq).trim()
        const def = t.slice(eq + 1).trim()
        return ` ${name}: any = ${def}`
      }
      return ` ${t}: any`
    })
    .join(',')
}

for (const f of files) {
  let s = fs.readFileSync(f, 'utf8')
  const before = s

  /* ---------- 模板 ---------- */
  // text 组件没有 hover-class
  s = s.replace(/<text([^>]*?) hover-class="hov"/g, '<text$1')
  // v-model 修饰符 uvue 不支持
  s = s.replace(/v-model\.(trim|number|lazy)=/g, 'v-model=')
  // 内联 gap
  s = s.replace(/style="([^"]*)"/g, (m, css) => {
    const cleaned = css
      .replace(/(^|;)\s*gap\s*:\s*[^;]+/g, '$1')
      .replace(/;\s*;/g, ';')
      .replace(/^;|;\s*$/g, '')
      .trim()
    return cleaned ? `style="${cleaned}"` : ''
  })

  /* ---------- 脚本 ---------- */
  s = s.replace(/(from\s*['"][^'"]+)\.vue(['"])/g, '$1.uvue$2')
  s = s.replace(/(from\s*['"][^'"]+)\.js(['"])/g, '$1.uts$2')
  // padStart 在模板与脚本里都要换（模板里也要能调用 pad2）
  s = s.replace(/String\(i \+ 1\)\.padStart\(2, '0'\)/g, 'pad2(i + 1)')
  s = s.replace(/const p = \(n\) => String\(n\)\.padStart\(2, '0'\)/g, "const p = (n: number): string => (n < 10 ? '0' + n.toString() : n.toString())")

  const sm = s.match(/(<script[^>]*>)([\s\S]*?)(<\/script>)/)
  if (sm) {
    let body = sm[2]
    const b2 = body
    // padStart → 自写 pad2
    body = body.replace(/String\(i \+ 1\)\.padStart\(2, '0'\)/g, 'pad2(i + 1)')
    body = body.replace(/const p = \(n\) => String\(n\)\.padStart\(2, '0'\)/g, "const p = (n: number): string => (n < 10 ? '0' + n.toString() : n.toString())")
    // 注册接口改成位置参数（uts 里不解构对象更稳）
    body = body.replace(
      /adminRegister\(\{\s*username: form\.username,\s*password: form\.password,\s*email: form\.email,\s*qq: form\.qq\s*\}\)/g,
      'adminRegister(form.username, form.password, form.email, form.qq)',
    )
    // 函数参数补 any（uts 强类型；js 版是无类型的）
    body = body.replace(/function\s+(\w+)\s*\(([^)]*)\)/g, (all, name, params) => {
      if (!params.trim()) return all
      if (params.split(',').every((p) => !p.trim() || p.includes(':'))) return all
      return `function ${name}(${typedParams(params)})`
    })
    body = body.replace(/(const\s+\w+\s*=\s*(?:async\s*)?)\(([^)]*)\)(\s*=>)/g, (all, head, params, arrow) => {
      if (!params.trim()) return all
      if (params.split(',').every((p) => !p.trim() || p.includes(':'))) return all
      return `${head}(${typedParams(params)})${arrow}`
    })
    if (body !== b2) s = s.replace(sm[0], sm[1] + body + sm[3])
  }

  /* ---------- 样式 ---------- */
  s = s.replace(/^(\s*)background:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|transparent)\s*;/gm, '$1background-color: $2;')
  s = s.replace(/min-height:\s*100vh;/g, 'flex: 1;')
  s = s.replace(/(-?\d+(?:\.\d+)?)vh;/g, '0;')
  s = s.replace(/^\s*pointer-events:[^;]+;\s*$/gm, '')

  /* ---------- 单点修补 ---------- */
  // 登录页：svg 校准环 → view 拼接
  if (f.replace(/\\/g, '/').endsWith('pages/login/login.uvue')) {
    s = s.replace(
      /<!-- 校准环装饰 -->\s*<view class="ornament">[\s\S]*?<\/view>/,
      `<!-- 校准环装饰：uvue 不支持 svg，用同心圆 + 六臂雪花拼 -->
    <view class="ornament">
      <view class="or-ring or1"></view>
      <view class="or-ring or2"></view>
      <view class="or-arm a0"></view>
      <view class="or-arm a60"></view>
      <view class="or-arm a120"></view>
      <view class="or-core"></view>
    </view>`,
    )
    if (!s.includes('.or-ring')) {
      s = s.replace(
        /\.ornament svg \{[^}]*\}/,
        `.or-ring {
  position: absolute;
  border-radius: 50%;
  border-width: 2rpx;
  border-style: solid;
  border-color: #14160f;
}

.or1 {
  left: 0;
  top: 0;
  width: 420rpx;
  height: 420rpx;
  border-style: dashed;
}

.or2 {
  left: 70rpx;
  top: 70rpx;
  width: 280rpx;
  height: 280rpx;
}

.or-arm {
  position: absolute;
  left: 208rpx;
  top: 90rpx;
  width: 4rpx;
  height: 240rpx;
  background-color: #14160f;
}

.a0 {
  transform: rotate(0deg);
}

.a60 {
  transform: rotate(60deg);
}

.a120 {
  transform: rotate(120deg);
}

.or-core {
  position: absolute;
  left: 203rpx;
  top: 203rpx;
  width: 14rpx;
  height: 14rpx;
  background-color: #e8450f;
  opacity: 0.9;
}`,
      )
    }
  }

  // docs/api 与 platform/home 需要 pad2 辅助函数
  if (s.includes('pad2(i + 1)') && !s.includes('function pad2(')) {
    s = s.replace(/(<script[^>]*>)/, `$1\nfunction pad2(n: number): string {\n  return n < 10 ? '0' + n.toString() : n.toString()\n}\n`)
  }

  if (s !== before) {
    fs.writeFileSync(f, s, 'utf8')
    touched++
  }
}

console.log(`后处理完成，改动文件 ${touched} / ${files.length}`)
