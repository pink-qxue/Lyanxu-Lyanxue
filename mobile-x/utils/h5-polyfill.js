/**
 * H5(Web) 专用补丁 —— 修复 HBuilderX 5.23 uni-app x web 编译链的 UTSJSONObject 兼容问题
 *
 * 背景：web 端 UTS 编译器会把所有对象字面量转成 new UTSJSONObject({...})，
 * 包括 vue compiler-sfc 生成的：
 *   Object.defineProperty(__returned__, '__isScriptSetup', { enumerable: false, value: true })
 * 而 UTSJSONObject 构造时会用 Object.defineProperties 给实例挂上 get/set 等
 * 13 个自身方法属性（initUTSJSONObjectProperties），导致它被当作属性描述符时，
 * Chrome 的 ToPropertyDescriptor 读到 get/set 与 value 并存，抛出：
 *   "Cannot both specify accessors and a value or writable attribute"
 * 进而导致页面 setup 崩溃、模板绑定全部丢失（白屏半截 / 卡片消失）。
 *
 * 处理：包一层 Object.defineProperty / defineProperties，当描述符是
 * UTSJSONObject 实例时，清洗成纯数据描述符（剥离 get/set 等方法属性）。
 * 只对 UTSJSONObject 实例生效，不影响 Vue 响应式系统的正常 accessor 描述符。
 */
/* #ifdef WEB */
(function () {
  var isUJO = function (d) {
    try {
      return typeof UTSJSONObject !== 'undefined' && d instanceof UTSJSONObject
    } catch (e) {
      return false
    }
  }
  // 只保留数据描述符四个字段；undefined 字段 Chrome 会视为不存在
  var clean = function (d) {
    return {
      configurable: d.configurable,
      enumerable: d.enumerable,
      value: d.value,
      writable: d.writable,
    }
  }
  var dp = Object.defineProperty
  Object.defineProperty = function (o, k, d) {
    if (d && typeof d === 'object' && isUJO(d)) d = clean(d)
    return dp(o, k, d)
  }
  var dps = Object.defineProperties
  if (dps) {
    Object.defineProperties = function (o, m) {
      if (m && typeof m === 'object' && isUJO(m)) {
        var n = {}
        m.forEach(function (v, k) {
          n[k] = v && typeof v === 'object' && isUJO(v) ? clean(v) : v
        })
        m = n
      }
      return dps(o, m)
    }
  }
})()
/* #endif */
