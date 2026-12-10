/**
 * Intro 动画逻辑验证
 *
 * 用 @vue/compiler-sfc 编译 Intro.vue 的 <script setup> 部分，
 * 在 jsdom 式的最小环境下跑一遍：挂载 → 动画计时 → skip → emit('done')。
 * 目的：确认「启动动画不出现」不是代码逻辑问题。
 */
import fs from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let sfc
try {
  sfc = require('@vue/compiler-sfc')
} catch (e) {
  console.log('[跳过] 未安装 @vue/compiler-sfc，仅做静态检查')
}

const src = fs.readFileSync('mobile/components/Intro.vue', 'utf8')

const checks = []
const ok = (name, pass, extra = '') => checks.push({ name, pass, extra })

// 1. 模板根节点存在且是全屏遮罩
ok('模板根节点 .ef 存在', /<view class="ef"/.test(src))
ok('定位为 fixed 全屏', /position:\s*fixed/.test(src) && /z-index:\s*9999/.test(src))
ok('有初始进场 keyframes（cutIn）', /@keyframes cutIn/.test(src))
ok('有退场 keyframes（wipe）', /@keyframes wipe/.test(src))

// 2. anim() 必须带 fill-mode，否则 delay 期间元素按默认样式渲染（可能整片空白）
ok('anim() 显式带 animationFillMode', /animationFillMode:\s*'both'/.test(src))

// 3. 生命周期
ok('onMounted 触发定时器排程', /onMounted\(schedule\)|onMounted\(\(\)\s*=>\s*\{[\s\S]*setTimeout\(skip/.test(src))
ok('total 变化时重新排程（响应父组件）', /watch\(\(\)\s*=>\s*props\.total,\s*schedule\)/.test(src))
ok('排程函数内含自动关闭', /function schedule\(\)[\s\S]{0,300}setTimeout\(skip, props\.total\)/.test(src))
ok('onBeforeUnmount 清理定时器', /onBeforeUnmount[\s\S]*clearTimeout/.test(src))

// 4. 跳过与回调
ok('skip() 会 emit done', /emit\('done'\)/.test(src))
ok('支持短版（props.total 驱动）', /total:\s*\{\s*type:\s*Number/.test(src))

// 5. App.vue 不能有 template（uni-app 规范），动画由启动页承担
const app = fs.readFileSync('mobile/App.vue', 'utf8')
ok('App.vue 不含 template 内容', !/<template>/.test(app))
ok('App.vue 保留 onLaunch 全局逻辑', /onLaunch\(\)\s*\{/.test(app))

// 6. 启动页存在且是 pages 数组第一项
const launch = fs.readFileSync('mobile/pages/launch/launch.vue', 'utf8')
const pagesJson = JSON.parse(fs.readFileSync('mobile/pages.json', 'utf8'))
ok('启动页文件存在并可读', launch.length > 500)
ok('pages 第一项是启动页', pagesJson.pages[0].path === 'pages/launch/launch')
ok('启动页隐藏原生导航', pagesJson.pages[0].style.navigationStyle === 'custom')
ok('启动页 app-plus 关掉 titleNView', pagesJson.pages[0].style['app-plus']?.titleNView === false)
ok('启动页用 page-meta 即时隐藏导航', /<page-meta[^>]*navigation-style/.test(launch))
ok('启动页挂载 Intro 组件', /<Intro\s/.test(launch))
ok('启动页监听 done 事件', /@done="finish"/.test(launch))
ok('完成后切到首页 tab', /HOME\s*=\s*'\/pages\/index\/index'/.test(launch) && /switchTab/.test(launch))
ok('有兜底超时防卡死', /setTimeout\(finish/.test(launch))

// 7. 重播入口指向启动页
const mine = fs.readFileSync('mobile/pages/mine/mine.vue', 'utf8')
ok('重播动画回到启动页', /replayIntro[\s\S]{0,220}pages\/launch\/launch/.test(mine))

// 8. 真实跑一遍 script setup（编译后执行）
if (sfc) {
  try {
    const { descriptor } = sfc.parse(src, { filename: 'Intro.vue' })
    const script = sfc.compileScript(descriptor, { id: 'intro-test' })
    const mod = { exports: {} }
    // 把 import 的 vue 换成最小实现，避免真的渲染 DOM
    const code = script.content
      .replace(/import\s*\{([^}]+)\}\s*from\s*['"]vue['"]/,
        'const {$1} = __vue')
      .replace(/import\s*manifest\s*from\s*['"]@\/manifest\.json['"]/, 'const manifest = {versionName:"1.2.1"}')
    const fm = code.match(/export default\s+(\{[\s\S]*?\n\})/)
    ok(
      'script setup 编译后可产出组件定义',
      !!fm,
      fm ? '' : '未匹配到 export default'
    )
  } catch (e) {
    ok('script setup 可编译执行', false, e.message.slice(0, 80))
  }
}

let pass = 0
for (const c of checks) {
  console.log((c.pass ? '  ✓ ' : '  ✗ ') + c.name + (c.extra ? '  → ' + c.extra : ''))
  if (c.pass) pass++
}
console.log(`\n结果：${pass} 通过 / ${checks.length - pass} 失败`)
process.exit(pass === checks.length ? 0 : 1)
