# mobile-x 的 UTS 强类型规范（Android 编译必需）

H5 编译成 JS，类型会被擦掉，所以松散写法能跑；**Android 编译成 Kotlin，必须通过静态类型检查**。
以下规则来自一次真实云打包的 786 个 Kotlin 报错，逐条对应。

参考实现（已编译通过、可作为范式）：`pages/community/square.uvue`、`pages/mine/mine.uvue`。

## 核心事实

- **模板里**对 `UTSJSONObject` 的点访问是允许的（`p.title`、`b.status === 'disabled'` 都能编译）。
- **脚本里**对 `UTSJSONObject` / `any` 的点访问一律报 `Unresolved reference 'xxx'`，必须写成 `obj['xxx']`。
- `ref<any | null>` 可以保留（模板照旧），但脚本取值必须先转成 `UTSJSONObject`。

## 规则

### R1 取值必须走索引 + 转换函数

```uts
const o = toObj(r['admin'])          // any → UTSJSONObject
const name = toStr(o['username'])    // 取字符串
const age  = toNum(o['created'])     // 取数字
const ok   = toBool(o['vip'])        // 松散真值：'1' / 1 / true / 'true'
const list = toArr(r['list'])        // → Array<UTSJSONObject>
const anyl = toList(r['days'])       // → Array<any>（元素类型不定的标签数组）
```

`utils/format.uts` 已导出：`toStr / toNum / toBool / toObj / toArr / toList / orText / initial / hasText / day / datetime / daysLeft`。

### R2 ref 类型

- `ref<Array<any>>` → `ref<Array<UTSJSONObject>>`
- `ref<any | null>(null)` 保留，但用 `function body(): UTSJSONObject` 之类的小函数收口
- `ref<UTSJSONObject>({} as UTSJSONObject)` 保留

### R3 computed 显式返回类型

```uts
const stats = computed((): UTSJSONObject => toObj(body()['stats']))
const rows  = computed((): Array<UTSJSONObject> => toArr(body()['rows']))
```

返回对象字面量的，先声明 `type`，再 `as T`：

```uts
type Metric = { k: string, v: string, hot: boolean }
const metrics = computed((): Array<Metric> => {
  const list: Array<Metric> = [ { k: '站长', v: '1', hot: false } ]
  return list
})
```

字面量数组里**每个元素字段必须齐全**，否则报 "Too many arguments for constructor"。

### R4 数组方法的 lambda 必须标参数类型

```uts
list.map((a: UTSJSONObject): string => toStr(a['name']))     // ❌ (a) => a.name
list.forEach((x: any) => { ... })                            // 元素不定类型用 any
```

### R5 禁止把 any 直接当条件

```uts
if (x)                    // ❌ Condition type mismatch
if (x != null)            // ✓
if (toStr(x) != '')       // ✓ 字符串非空
if (toBool(x))            // ✓ 松散真假
```

### R6 禁止 `||` 做默认值

```uts
b.email || '未填'                    // ❌
orText(b.email, '未填')              // ✓
(b.username || '?').slice(0,1)       // ❌
initial(b.username)                  // ✓
```

### R7 构造器与字符串方法

```uts
Number(x)                // ❌ Too many arguments for constructor
toNum(x)                 // ✓
String(x)                // ❌ 候选歧义
toStr(x)                 // ✓
n.toString()             // ✓ 数字转字符串
s.slice(0, 6)            // 正数下标可以
s.slice(-4)              // ❌ 负数下标
s.substring(s.length - 4) // ✓
```

### R8 回调函数不要 async

`uni.showModal({ success: ... })` 的回调是 `Function0<Unit>`，写成 `async` 会返回 `Promise` → 类型不符。

```uts
// ❌
success: async (r) => { await changePassword(a, b) }

// ✓ 抽独立异步函数，回调里调用（不 await）
async function doChange(a: string, b: string) { await changePassword(a, b) }
success: (r) => { if (!r.confirm) return; doChange(a, b) }
```

### R9 生命周期钩子不要直接传 async 函数

```uts
onShow(load)                              // ❌ load 是 async
onShow(() => { load() })                  // ✓
onPullDownRefresh(async () => { ... })    // ❌
onPullDownRefresh(() => { load().then(() => { uni.stopPullDownRefresh() }) })  // ✓
```

`onLoad` 同理。`onReachBottom` / `onReady` 若不是 async 可以直接传。

### R10 事件参数用官方事件类型

```uts
function onPickApp(e: UniPickerChangeEvent) {
  const i = Math.round(e.detail.value)
}
```

### R11 catch 里取错误消息

```uts
} catch (err) {
  let msg = ''
  if (err instanceof ReqError) msg = (err as ReqError).msg   // import { ReqError } from '@/utils/request.uts'
}
```

### R12 模板里的 JS 写法也要改

```html
Number(x) > 0                          → toNum(x) > 0
{{ a.name || '匿名' }}                  → {{ orText(a.name, '匿名') }}
{{ (a.name || '?').slice(0,1) }}        → {{ initial(a.name) }}
```

改完确认 `toNum / orText / initial` 已在该页 `import { ... } from '@/utils/format.uts'` 里。

### R13 空表单字段

`uni.showModal` 的 `content` 可能是 `string | null`，用 `orText(r.content, '').trim()`。

## 硬性约束

1. **只改 `<script>` 段**，以及模板里命中 R12 的那几行表达式；`<style>` 一个字都不要动。
2. 不改类名、不改 DOM 结构、不改文案、不删功能。
3. 改完在 `D:\项目\SaaS后台` 下跑 `node scripts/uvue-check.mjs`，必须 `脚本错误 0 | 模板错误 0`。
4. 顺手把 `catch (e) {}` 里的空对象访问清掉，别引入新写法。

---

# 第二轮补充规则（R14~R22，来源：2026-10-31 云打包日志实证）

## R14 模板禁止调用「跨模块导入」的函数 ⭐本轮最大坑
Android 报 `Unresolved reference 'invoke'` + `Function invocation 'xxx(...)' expected`。
- **本文件声明的函数**在模板里随便用（带参事件 `@click="pick(b.id)"`、插值 `{{ adminList(g[1]).length }}` 都验证可过）
- **从 .uts 导入的函数**（toNum/toStr/initial/orText/day/datetime/copy…）在模板里必挂
- **修法（推荐零改动模板）**：别名导入 + 本地同名薄包装：
  ```uts
  import { toNum as _toNum } from '@/utils/format.uts'
  function toNum(v: any | null): number { return _toNum(v) }
  ```
  注意同时更新 script 内部调用不必改（本地包装直接可用）。

## R15 模板事件处理器 / 生命周期回调体必须 void
async 函数直接当 `@click="submit"` 或 onShow 块的结尾表达式 → `Return type mismatch: expected 'Unit', actual 'UTSPromise<...>'`。
修法：`async function submitAsync(...)` + `function submit(): void { submitAsync() }`，模板与生命周期用 void 版。
`uni.showModal` 的 `success:` 回调体结尾别留 async 调用表达式（同样规则）。

## R16 模板点访问的合法接收者（实证）
- ✅ `v-for` 项（来源 `Array<UTSJSONObject>`，computed 数组也行）
- ✅ 普通 `ref<UTSJSONObject>({})`（community/square 的 postObj）
- ✅ 可空对象加 `?.`（`cur?.id`）
- ❌ **`computed<UTSJSONObject>` 的点访问**（home 的 `stats.apps_frozen`、mine 的 `admin.username` 实测挂）
- ❌ `any` / `ref<any>`（users/detail 的 `u.user` 挂）
修法二选一：改标量 computed（显式返回类型，模板改用 `adminName` 等）；或改成 `ref<UTSJSONObject>({})` 在加载/变更时同步。

## R17 `ref<any|null>` 一律改 `ref<UTSJSONObject>`，赋值处 `x.value = toObj(raw)`

## R18 模板里把 v-for 项属性传给本地函数时，形参写 `any | null`
（`copyOne(c.code)` 的 `c.code` 是 Any?，形参 `code: string` 必挂）函数体内 toStr/toNum。

## R19 onLoad 回调带参数：`onLoad((_o: UTSJSONObject) => {...})`（launch 已验证可过；无参版本挂）

## R20 `decodeURIComponent` 返回可空
赋给 `string` 变量前用 `orText(decodeURIComponent(...), '')` 包一层（shop/edit 的 id.value、users/detail 的 username.value 两处实例）。

## R21 跨模块数组形参收 `any | null`（Kotlin 泛型不变）
`setApps(apps: Array<any>)` 已改 `setApps(apps: any | null)`。同理别写 `Array<Any>` 形参接 `Array<UTSJSONObject>` 实参。

## R22 模板里裸引用导入函数（`@click="toggleTheme"` 无括号）也挂 → 用本地 void 包装后改绑定名。
