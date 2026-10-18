<template>
  <view class="page">
    <!-- 站长 -->
    <view class="card me-card">
      <view class="row">
        <view class="avatar big">{{ (admin.username || '?').slice(0, 1).toUpperCase() }}</view>
        <view class="grow">
          <view class="row between">
            <text class="name ellipsis" style="max-width: 60%">{{ admin.username || '未登录' }}</text>
            <view class="badge" :class="admin.vip === 'true' ? 'badge-accent' : ''">{{ admin.vip === 'true' ? 'VIP 站长' : '普通站长' }}</view>
          </view>
          <view class="tiny faint" style="margin-top: 6rpx">
            {{ admin.email || '未绑定邮箱' }}<text v-if="admin.qq"> · QQ {{ admin.qq }}</text>
          </view>
          <view class="tiny faint mono" style="margin-top: 2rpx">注册于 {{ day(admin.created) }}</view>
        </view>
      </view>
    </view>

    <!-- 当前应用 -->
    <view class="card">
      <view class="card-hd">
        <view class="card-title">当前应用 / APP</view>
        <text class="tiny faint">{{ apps.length }} 个</text>
      </view>

      <view v-if="!apps.length" class="empty" style="padding: 24rpx 0 10rpx">账号下还没有应用</view>

      <template v-else>
        <picker mode="selector" :range="appNames" :value="appIndex" @change="onPickApp">
          <view class="picker-row">
            <view class="grow">
              <view class="small strong ellipsis">{{ appName }}</view>
              <view class="tiny faint mono" style="margin-top: 2rpx">{{ store.appid }}</view>
            </view>
            <text class="tiny" style="color: #ff5a1f">切换 ›</text>
          </view>
        </picker>

        <view class="divider"></view>

        <view class="kv">
          <text class="k">AppID</text>
          <text class="v mono" @click="copy(store.appid)">{{ store.appid || '—' }}</text>
        </view>
        <view class="kv">
          <text class="k">密钥 Secret</text>
          <text class="v mono ellipsis" @click="copy(cur.secret)">{{ mask(cur.secret) }}</text>
        </view>
        <view class="kv">
          <text class="k">服务器地址</text>
          <text class="v mono ellipsis" @click="copy(APP.baseUrl)">{{ APP.baseUrl }}</text>
        </view>

        <view class="row" style="gap: 14rpx; margin-top: 18rpx">
          <button class="btn btn-sm grow" @click="rename">改应用名</button>
          <button class="btn btn-sm grow" @click="resetSecret">重置密钥</button>
        </view>
      </template>

      <button class="btn btn-primary btn-block" style="margin-top: 18rpx" @click="createApp">+ 新建应用</button>
    </view>

    <!-- 账号设置 -->
    <view class="card card-flat">
      <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
        <view class="card-title">账号 / ACCOUNT</view>
      </view>
      <view class="li" @click="changePwd">
        <text class="grow small">修改密码</text>
        <text class="tiny faint">›</text>
      </view>
      <view class="li" @click="changeMail">
        <text class="grow small">修改邮箱</text>
        <text class="tiny faint ellipsis" style="max-width: 45%">{{ admin.email || '未绑定' }} ›</text>
      </view>
      <view class="li" @click="go('/pages/feedback/list')">
        <text class="grow small">意见反馈</text>
        <text class="tiny faint">›</text>
      </view>
      <view class="li" @click="openWeb">
        <text class="grow small">电脑端后台</text>
        <text class="tiny faint">功能更全 ›</text>
      </view>
    </view>

    <button class="btn btn-danger btn-block" style="margin-top: 10rpx" @click="logout">退出登录</button>

    <view class="footer">LYANXU RELAY · MOBILE CONSOLE v1.1</view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { APP } from '@/config.js'
import { store, isLogin, setAppid, setApps, currentApp, currentAppName, clearAuth, patchAdmin } from '@/utils/store.js'
import { adminMe, adminLogout, changePassword, changeEmail, appsList, appCreate, appSecretReset, appRename } from '@/utils/api.js'
import { toast, toastOk, confirm, alert, copy, day } from '@/utils/format.js'

const admin = computed(() => store.admin || {})
const apps = computed(() => store.apps || [])
const appNames = computed(() => apps.value.map((a) => `${a.name}（${a.appid}）`))
const appIndex = computed(() => Math.max(0, apps.value.findIndex((a) => a.appid === store.appid)))
const appName = computed(() => currentAppName())
const cur = computed(() => currentApp() || {})

const mask = (s) => (s ? String(s).slice(0, 6) + '••••••' + String(s).slice(-4) : '—')

function go(url) {
  uni.navigateTo({ url })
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
    patchAdmin(r.admin || {})
    setApps(r.apps || [])
  } catch (e) {}
}

function onPickApp(e) {
  const i = Number(e.detail.value)
  const a = apps.value[i]
  if (!a) return
  setAppid(a.appid)
  toastOk('已切换到 ' + a.name)
}

/* ---------------- 应用 ---------------- */
function createApp() {
  uni.showModal({
    title: '新建应用',
    editable: true,
    placeholderText: '应用名称，如：我的工具站',
    success: async (r) => {
      if (!r.confirm) return
      const name = (r.content || '').trim()
      if (!name) return toast('请输入应用名称')
      try {
        const res = await appCreate(name)
        const list = await appsList()
        setApps(list.list || [])
        if (res?.app?.appid) setAppid(res.app.appid)
        toastOk('创建成功')
      } catch (e) {}
    },
  })
}

function rename() {
  uni.showModal({
    title: '修改应用名',
    editable: true,
    content: cur.value?.name || '',
    placeholderText: '新名称',
    success: async (r) => {
      if (!r.confirm) return
      const name = (r.content || '').trim()
      if (!name) return toast('请输入名称')
      try {
        await appRename(name)
        const list = await appsList()
        setApps(list.list || [])
        toastOk('已修改')
      } catch (e) {}
    },
  })
}

async function resetSecret() {
  if (!(await confirm('重置后旧密钥立即失效，已上线的 App 需要同步更新。确定重置吗？', '重置密钥'))) return
  try {
    const r = await appSecretReset()
    const list = await appsList()
    setApps(list.list || [])
    await alert('新密钥：\n' + (r.secret || ''), '已重置')
  } catch (e) {}
}

/* ---------------- 账号 ---------------- */
function changePwd() {
  uni.showModal({
    title: '修改密码',
    editable: true,
    placeholderText: '请输入原密码',
    success: (r1) => {
      if (!r1.confirm) return
      const oldpass = (r1.content || '').trim()
      if (!oldpass) return toast('请输入原密码')
      uni.showModal({
        title: '设置新密码',
        editable: true,
        placeholderText: '至少 6 位',
        success: async (r2) => {
          if (!r2.confirm) return
          const newpass = (r2.content || '').trim()
          if (newpass.length < 6) return toast('新密码不能少于 6 位')
          try {
            await changePassword(oldpass, newpass)
            toastOk('密码已修改')
          } catch (e) {}
        },
      })
    },
  })
}

function changeMail() {
  uni.showModal({
    title: '修改邮箱',
    editable: true,
    content: admin.value.email || '',
    placeholderText: 'name@example.com',
    success: async (r) => {
      if (!r.confirm) return
      const email = (r.content || '').trim()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('邮箱格式不正确')
      try {
        await changeEmail(email)
        patchAdmin({ email })
        toastOk('邮箱已修改')
      } catch (e) {}
    },
  })
}

function openWeb() {
  // #ifdef H5
  window.open(location.origin + '/#/login', '_blank')
  // #endif
  // #ifndef H5
  uni.showModal({ title: '电脑端后台', content: '请在浏览器打开：\n' + APP.baseUrl, showCancel: false })
  // #endif
}

async function logout() {
  if (!(await confirm('退出后需要重新输入账号密码登录。'))) return
  try {
    await adminLogout()
  } catch (e) {}
  clearAuth()
  uni.reLaunch({ url: '/pages/login/login' })
}

onShow(refresh)
</script>

<style scoped>
.me-card {
  background: linear-gradient(135deg, #fff 0%, #fff9f6 100%);
  border-color: #ffd8c7;
}

.avatar.big {
  width: 96rpx;
  height: 96rpx;
  font-size: 40rpx;
}

.name {
  font-size: 32rpx;
  font-weight: 700;
}

.picker-row {
  display: flex;
  align-items: center;
  padding: 18rpx 20rpx;
  background: #fbfaf7;
  border: 1rpx solid #eeebe2;
  border-radius: 10rpx;
}

.kv {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8rpx 0;
}

.k {
  font-size: 24rpx;
  color: #8a8d91;
  flex-shrink: 0;
  margin-right: 20rpx;
}

.v {
  font-size: 24rpx;
  max-width: 66%;
  text-align: right;
}
</style>
