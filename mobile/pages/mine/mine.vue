<template>
  <view class="page-wrap" :class="themeCls">
  <scroll-view class="page-scroll page-anim" :class="{ 'page-in': entered }" scroll-y :show-scrollbar="false">
    <view class="page rail-page">
    <!-- 站长 -->
    <view class="card me-card">
      <view class="row">
        <view class="avatar big">
          <image v-if="adminQq != ''" class="avatar-img" :src="qqAvatar" mode="aspectFill" />
          <text v-else>{{ adminAvatar }}</text>
        </view>
        <view class="grow">
          <view class="row between">
            <text class="name ellipsis" style="max-width: 60%">{{ adminName }}</text>
            <view class="badge" :class="isVip ? 'badge-accent' : ''"><text>{{ isVip ? 'VIP 站长' : '普通站长' }}</text></view>
          </view>
          <view class="tiny faint" style="margin-top: 6rpx"><text>
            {{ adminEmail }}</text><text v-if="adminQq != ''"> · QQ {{ adminQq }}</text>
          </view>
          <view class="tiny faint mono" style="margin-top: 2rpx"><text>注册于 {{ adminCreated }}</text></view>
        </view>
      </view>
    </view>

    <!-- 当前应用 -->
    <view class="card">
      <view class="card-hd">
        <view class="card-title"><text>当前应用 / APP</text></view>
        <text class="tiny faint">{{ apps.length }} 个</text>
      </view>

      <view v-if="!apps.length" class="empty" style="padding: 24rpx 0 10rpx"><text>账号下还没有应用</text></view>

      <template v-else>
        <picker mode="selector" :range="appNames" :value="appIndex" @change="onPickApp">
          <view class="picker-row">
            <view class="grow">
              <view class="small strong ellipsis"><text>{{ appName }}</text></view>
              <view class="tiny faint mono" style="margin-top: 2rpx"><text>{{ store.appid }}</text></view>
            </view>
            <text class="tiny switch-hint">切换 ›</text>
          </view>
        </picker>

        <view class="divider"></view>

        <view class="kv">
          <text class="k">AppID</text>
          <text class="v mono" @click="copy(store.appid)">{{ store.appid != '' ? store.appid : '—' }}</text>
        </view>
        <view class="kv">
          <text class="k">密钥 Secret</text>
          <text class="v mono ellipsis" @click="copy(curSecret)">{{ curSecretMasked }}</text>
        </view>
        <view class="kv">
          <text class="k">服务器地址</text>
          <text class="v mono ellipsis" @click="copy(APP.baseUrl)">{{ APP.baseUrl }}</text>
        </view>

        <view class="row" style="margin-top: 18rpx">
          <button class="btn btn-sm grow" @click="rename">改应用名</button>
          <button class="btn btn-sm grow" @click="resetSecret">重置密钥</button>
        
        </view>
      </template>

      <button class="btn btn-primary btn-block" style="margin-top: 18rpx" @click="createApp">+ 新建应用</button>
    </view>

    <!-- 账号设置 -->
    <view class="card card-flat">
      <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
        <view class="card-title"><text>账号 / ACCOUNT</text></view>
      </view>
      <view class="li" @click="doToggleTheme" hover-class="hov">
        <text class="grow small">深色模式</text>
        <text class="tiny" :style="themeDark ? 'color: #2bd9a6' : ''">
          <text>{{ themeDark ? '已开启' : '已关闭' }}</text>
          <text> ›</text>
        </text>
      </view>
      <view class="li" @click="changePwd" hover-class="hov">
        <text class="grow small">修改密码</text>
        <text class="tiny faint">›</text>
      </view>
      <view class="li" @click="changeMail" hover-class="hov">
        <text class="grow small">修改邮箱</text>
        <text class="tiny faint ellipsis" style="max-width: 45%">{{ adminEmail }} ›</text>
      </view>
      <view class="li" @click="changeQq" hover-class="hov">
        <text class="grow small">绑定QQ</text>
        <text class="tiny faint ellipsis" style="max-width: 45%">{{ adminQq != '' ? 'QQ ' + adminQq : '未绑定' }} ›</text>
      </view>
      <view class="li" @click="go('/pages/feedback/list')" hover-class="hov">
        <text class="grow small">意见反馈</text>
        <text class="tiny faint">›</text>
      </view>
    </view>

    <!-- 关于 / 检测更新 -->
    <view class="card card-flat">
      <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
        <view class="card-title"><text>关于 / ABOUT</text></view>
        <text class="tiny faint mono">v{{ APP_VERSION }}</text>
      </view>
      <view class="li" @click="go('/pages/docs/api')" hover-class="hov">
        <text class="grow small">接口文档</text>
        <text class="tiny faint">用户侧 40 · 管理侧 56 ›</text>
      </view>
      <view class="li" @click="checkUpdate" hover-class="hov">
        <text class="grow small">检测更新</text>
        <text class="tiny faint">
          <text v-if="updateState === 'checking'">检测中…</text>
          <text v-else-if="updateState === 'new'" style="color: #0eb58a">有新版本 {{ updateInfo.latest }} ›</text>
          <text v-else-if="updateState === 'latest'" style="color: #2f6b3f">已是最新</text>
          <text v-else-if="updateState === 'error'">检测失败，点此重试 ›</text>
          <text v-else>当前 v{{ APP_VERSION }} ›</text>
        </text>
      </view>
      <view class="li" @click="replayIntro" hover-class="hov">
        <text class="grow small">重播开场动画</text>
        <text class="tiny faint">15 秒完整版 ›</text>
      </view>
      <view class="li" @click="openWeb" hover-class="hov">
        <text class="grow small">电脑端后台</text>
        <text class="tiny faint">功能更全 ›</text>
      </view>
    </view>

    <!-- 站长社区 / 平台后台：平台入口只对 is_platform=1 的账号显示（和网页端一致） -->
    <view class="card card-flat">
      <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
        <view class="card-title"><text>站长社区 / MORE</text></view>
      </view>
      <view class="li" @click="go('/pages/community/square')" hover-class="hov">
        <text class="grow small">站长社区</text>
        <text class="tiny faint">全平台站长交流 ›</text>
      </view>
      <view v-if="canPlatform" class="li" @click="toPlatform" hover-class="hov">
        <text class="grow small">平台后台</text>
        <text class="tiny faint">平台管理员 · 免登录进入 ›</text>
      </view>
    </view>

    <button class="btn btn-danger btn-block" style="margin-top: 10rpx" @click="logout">退出登录</button>

    <view class="footer"><text>LYANXU RELAY · MOBILE CONSOLE v{{ APP_VERSION }}</text></view>
    <!-- 侧边悬浮导航 -->
    </view>
  </scroll-view>

  <!-- 底部导航（半透明悬浮） -->
  <NavRail current="/pages/mine/mine" />
</view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { themeCls, themeDark, toggleTheme, useNavTheme } from '@/utils/theme.js'
import { onShow, onReady } from '@dcloudio/uni-app'
import { APP } from '@/config.js'
import { store, isLogin, setAppid, setApps, currentApp, currentAppName, patchAdmin, clearAuth, isPlatformAdmin } from '@/utils/store.js'
import {
  adminMe,
  adminLogout,
  changePassword,
  changeEmail,
  changeQQ,
  appsList,
  appCreate,
  appSecretReset,
  appRename,
  appCheckUpdate,
} from '@/utils/api.js'
import { isPlatformLogin, savePlatformAuth, clearPlatformAuth } from '@/utils/pstore.js'
import { ReqError } from '@/utils/request.js'
import { toast, toastOk, confirm, alert, platform, toStr, toNum, toObj, toArr } from '@/utils/format.js'
import { initial as _initial, orText as _orText, day as _day, copy as _copy } from '@/utils/format.js'
import { APP_VERSION, APP_VERSION_CODE } from '@/utils/version.js'

/** 模板里只能调用本文件声明的函数（R14），导入函数用同名薄包装 */
function initial(v) { return _initial(v) }
function orText(v, def) { return _orText(v, def) }
function day(v) { return _day(v) }
function copy(v) { _copy(v) }

function doToggleTheme() { toggleTheme() }

/** 页面入场动画：onReady 后翻转状态触发 transition */
const entered = ref(false)
onReady(() => {
  setTimeout(() => {
    entered.value = true
  }, 30)
})

const admin = computed(() => toObj(store.admin))
const apps = computed(() => toArr(store.apps))
const appName = computed(() => currentAppName())
const cur = computed(() => toObj(currentApp()))

const appNames = computed(() => apps.value.map((a) => {
  return toStr(a['name']) + '（' + toStr(a['appid']) + '）'
}))

const appIndex = computed(() => {
  const list = apps.value
  for (let i = 0; i < list.length; i++) {
    if (toStr(list[i]['appid']) == store.appid) return i
  }
  return 0
})

function mask(s) {
  const v = toStr(s)
  if (v.length <= 10) return v == '' ? '—' : v
  return v.substring(0, 6) + '••••••' + v.substring(v.length - 4)
}

/* 标量 computed：模板禁止对 computed<UTSJSONObject> 做点访问（R16） */
const adminName = computed(() => orText(admin.value['username'], '未登录'))
const adminAvatar = computed(() => initial(admin.value['username']))
const isVip = computed(() => toStr(admin.value['vip']) == 'true')
const adminEmail = computed(() => orText(admin.value['email'], '未绑定邮箱'))
const adminQq = computed(() => toStr(admin.value['qq']))
/* 绑定 QQ 后用腾讯官方头像接口（qlogo）显示 QQ 头像 */
const qqAvatar = computed(() => 'https://q1.qlogo.cn/g?b=qq&nk=' + adminQq.value + '&s=640')
const adminCreated = computed(() => day(admin.value['created']))
/* 平台管理员（admin 这类账号 is_platform='true'）才显示平台后台入口 */
const canPlatform = computed(() => isPlatformAdmin())
const curSecret = computed(() => toStr(cur.value['secret']))
const curSecretMasked = computed(() => mask(curSecret.value))
const curAppid = computed(() => cur.value['appid'] ?? '')

function go(url) {
  uni.navigateTo({ url: url })
}

function guard() {
  if (!isLogin()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return false
  }
  return true
}

async function refresh() {
  if (!guard()) return
  try {
    const r = await adminMe()
    const a = r['admin']
    if (a != null) patchAdmin(a)
    setApps(toArr(r['apps']))
    /* 平台管理员：后端每次 /me 都会重签一张平台令牌，存下来保证能免登录进平台后台 */
    const pt = toStr(r['platform_token'])
    if (pt != '') savePlatformAuth({ token: pt })
  } catch (e) {}
}

function onPickApp(e) {
  const i = Math.round(toNum(e.detail.value))
  const list = apps.value
  if (i < 0 || i >= list.length) return
  const a = list[i]
  setAppid(toStr(a['appid']))
  toastOk('已切换到 ' + toStr(a['name']))
}

/* ---------------- 应用 ---------------- */

async function doCreateApp(name) {
  try {
    const res = await appCreate(name)
    const list = await appsList()
    setApps(toArr(list['list']))
    const ap = toObj(res['app'])
    const newId = toStr(ap['appid'])
    if (newId != '') setAppid(newId)
    toastOk('创建成功')
  } catch (e) {}
}

function createApp() {
  uni.showModal({
    title: '新建应用',
    editable: true,
    placeholderText: '应用名称，如：我的工具站',
    success: (r) => {
      if (!r.confirm) return
      const name = orText(r.content, '').trim()
      if (name == '') {
        toast('请输入应用名称')
        return
      }
      doCreateApp(name)
    },
  })
}

async function doRename(name) {
  try {
    await appRename(name)
    const list = await appsList()
    setApps(toArr(list['list']))
    toastOk('已修改')
  } catch (e) {}
}

function rename() {
  uni.showModal({
    title: '修改应用名',
    editable: true,
    content: toStr(cur.value['name']),
    placeholderText: '新名称',
    success: (r) => {
      if (!r.confirm) return
      const name = orText(r.content, '').trim()
      if (name == '') {
        toast('请输入名称')
        return
      }
      doRename(name)
    },
  })
}

async function resetSecret() {
  const ok = await confirm('重置后旧密钥立即失效，已上线的 App 需要同步更新。确定重置吗？', '重置密钥')
  if (!ok) return
  try {
    const r = await appSecretReset()
    const list = await appsList()
    setApps(toArr(list['list']))
    await alert('新密钥：\n' + toStr(r['secret']), '已重置')
  } catch (e) {}
}

/* ---------------- 账号 ---------------- */

async function doChangePwd(oldpass, newpass) {
  try {
    await changePassword(oldpass, newpass)
    toastOk('密码已修改')
  } catch (e) {}
}

function changePwd() {
  uni.showModal({
    title: '修改密码',
    editable: true,
    placeholderText: '请输入原密码',
    success: (r1) => {
      if (!r1.confirm) return
      const oldpass = orText(r1.content, '').trim()
      if (oldpass == '') {
        toast('请输入原密码')
        return
      }
      uni.showModal({
        title: '设置新密码',
        editable: true,
        placeholderText: '至少 6 位',
        success: (r2) => {
          if (!r2.confirm) return
          const newpass = orText(r2.content, '').trim()
          if (newpass.length < 6) {
            toast('新密码不能少于 6 位')
            return
          }
          doChangePwd(oldpass, newpass)
        },
      })
    },
  })
}

const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function doChangeMail(email) {
  try {
    await changeEmail(email)
    patchAdmin({ email: email })
    toastOk('邮箱已修改')
  } catch (e) {}
}

function changeMail() {
  uni.showModal({
    title: '修改邮箱',
    editable: true,
    content: toStr(admin.value['email']),
    placeholderText: 'name@example.com',
    success: (r) => {
      if (!r.confirm) return
      const email = orText(r.content, '').trim()
      if (!emailRx.test(email)) {
        toast('邮箱格式不正确')
        return
      }
      doChangeMail(email)
    },
  })
}

/* 绑定 / 修改 / 解绑 QQ：留空提交即解绑；绑好后头像位换成 QQ 头像 */
function changeQq() {
  uni.showModal({
    title: adminQq.value != '' ? '修改绑定QQ' : '绑定QQ',
    editable: true,
    content: adminQq.value,
    placeholderText: '输入QQ号，清空后提交即解绑',
    success: (r) => {
      if (!r.confirm) return
      applyQq(orText(r.content, '').trim())
    },
  })
}

async function applyQq(qq) {
  if (qq != '' && !/^\d{5,15}$/.test(qq)) {
    toast('QQ号只能是 5~15 位数字')
    return
  }
  try {
    await changeQQ(qq)
    patchAdmin({ qq })
    toastOk(qq != '' ? 'QQ 绑定成功，头像已更新' : 'QQ 已解绑')
  } catch (e) {}
}

function openWeb() {
  // #ifdef H5
  window.open(location.origin + '/#/login', '_blank')
  // #endif
  // #ifndef H5
  uni.showModal({ title: '电脑端后台', content: '请在浏览器打开：\n' + APP.baseUrl, showCancel: false })
  // #endif
}

/* ---------------- 检测更新 ---------------- */

const updateState = ref('idle') // idle | checking | new | latest | error
const updateInfo = ref(null)

function showUpdate(r) {
  const force = toStr(r['force']) == 'true'
  const curV = toStr(r['current'])
  const lines = [
    '当前版本 v' + (curV != '' ? curV : APP_VERSION),
    '最新版本 v' + toStr(r['latest']) + (force ? '（强制更新）' : ''),
    '',
    orText(r['content'], '暂无更新说明'),
  ]
  const link = toStr(r['link'])
  if (link != '') lines.push('', '下载地址：' + link)

  uni.showModal({
    title: force ? '必须更新后才能继续' : '发现新版本',
    content: lines.join('\n'),
    showCancel: !force,
    confirmText: link != '' ? '复制下载链接' : '知道了',
    cancelText: '稍后再说',
    success: (m) => {
      if (m.confirm && link != '') copy(link)
    },
  })
}

async function checkUpdate() {
  if (updateState.value == 'checking') return
  if (store.appid == '') {
    toast('请先在「当前应用」里创建或选择一个应用')
    return
  }
  updateState.value = 'checking'
  try {
    const r = await appCheckUpdate(APP_VERSION, APP_VERSION_CODE, platform(), store.appid)
    updateInfo.value = r
    if (toStr(r['has_update']) == 'true') {
      updateState.value = 'new'
      showUpdate(r)
    } else {
      updateState.value = 'latest'
      toastOk('已是最新版本 v' + APP_VERSION)
    }
  } catch (err) {
    updateState.value = 'error'
    let msg = ''
    if (err instanceof ReqError) msg = (err).msg
    // 服务器还是旧版时，app_check_update 根本没注册，会回「接口不存在」
    if (msg.indexOf('接口不存在') >= 0) {
      uni.showModal({
        title: '服务器版本过旧',
        content: '当前服务器上还没有「检测更新」接口（/api/app_check_update）。\n\n请把最新版后端覆盖到服务器并重启 Node 项目，再回来点一次。',
        showCancel: false,
      })
      return
    }
    toast(msg != '' ? msg : '检测失败，请稍后重试')
  }
}

/* ---------------- 重播开场动画 ---------------- */
function replayIntro() {
  // 清掉「已看过」标记，再回到启动页，就会走 15 秒完整版
  try {
    uni.removeStorageSync('lyx.intro.seen.v1')
  } catch (e) {}
  uni.reLaunch({ url: '/pages/launch/launch' })
}

/* ---------------- 平台后台入口 ---------------- */
function toPlatform() {
  // 平台令牌已在登录时存好（admin 这类账号），直接进概览；没有才回落到平台登录页
  uni.reLaunch({ url: isPlatformLogin() ? '/pages/platform/home' : '/pages/platform/login' })
}

async function logout() {
  const ok = await confirm('退出后需要重新输入账号密码登录。')
  if (!ok) return
  try {
    await adminLogout()
  } catch (e) {}
  clearAuth()
  /* 站长退出时平台令牌一并清掉，避免换个账号还能进平台后台 */
  clearPlatformAuth()
  uni.reLaunch({ url: '/pages/login/login' })
}

onShow(() => {
  refresh()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.me-card {
  background-color: #eaf0f8;
  border-color: rgba(19, 26, 48, 0.08);
}

.theme-dark .me-card {
  background-color: #1a2347;
  border-color: rgba(255, 255, 255, 0.08);
}

.avatar.big {
  width: 96rpx;
  height: 96rpx;
  font-size: 40rpx;
}

/* QQ 头像：圆角图片填满头像位 */
.avatar-img {
  width: 96rpx;
  height: 96rpx;
  border-radius: 999rpx;
}

.name {
  font-size: 32rpx;
  font-weight: 700;
}

.picker-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 18rpx 20rpx;
  background-color: #e7ebf4;
  border: 1rpx solid rgba(20, 22, 15, 0.12);
  border-radius: 0;
}

/* 暗色：应用切换行跟卡片同色，别留一块浅底 */
.theme-dark .picker-row {
  background-color: #1a2347;
  border-color: rgba(255, 255, 255, 0.1);
}

.switch-hint {
  color: #0eb58a;
}

.theme-dark .switch-hint {
  color: #2bd9a6;
}

.kv {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 8rpx 0;
}

.k {
  font-size: 24rpx;
  color: #9a9e90;
  flex-shrink: 0;
  margin-right: 20rpx;
}

.v {
  font-size: 24rpx;
  flex: 1;
  text-align: right;
}
</style>
