<template>
  <PfPage active="me" title="我的" subtitle="PLATFORM / ACCOUNT">
    <template v-if="me">
      <!-- 身份卡 -->
      <view class="card">
        <view class="row gap">
          <view class="me-avatar mono"><text>{{ avatarChar }}</text></view>
          <view class="grow">
            <view class="me-name"><text>{{ disName }}</text></view>
            <view class="tiny faint mono"><text>{{ username }} · {{ roleText }}</text></view>
          </view>
          <view class="badge" :class="roleBadge"><text>
            {{ roleShort }}
          </text></view>
        </view>
        <view class="divider"></view>
        <view class="kv"><text class="k">邮箱</text><text class="v">{{ emailText }}</text></view>
        <view class="kv"><text class="k">最近登录</text><text class="v">{{ lastLoginText }}</text></view>
        <view class="kv"><text class="k">登录 IP</text><text class="v mono">{{ lastLoginIpText }}</text></view>
      </view>

      <!-- 功能入口 -->
      <view class="card">
        <view class="card-hd"><view class="card-title"><text>管理功能 / MODULES</text></view></view>
        <view class="cellrow" @click="go('/pages/platform/users')" hover-class="hov">
          <view class="row" >
            <text class="idx mono">01</text><text class="small">终端用户</text>
          </view>
          <text class="faint mono">›</text>
        </view>
        <view class="cellrow" @click="go('/pages/platform/logs')" hover-class="hov">
          <view class="row" >
            <text class="idx mono">02</text><text class="small">操作日志</text>
          </view>
          <text class="faint mono">›</text>
        </view>
        <view class="cellrow" @click="go('/pages/platform/admins')" hover-class="hov">
          <view class="row" >
            <text class="idx mono">03</text><text class="small">平台账号</text>
          </view>
          <text class="faint mono">›</text>
        </view>
      </view>

      <!-- 改资料 / 改密码 -->
      <view class="card">
        <view class="card-hd"><view class="card-title"><text>账号设置 / SETTINGS</text></view></view>
        <view class="field">
          <view class="label"><text>昵称</text></view>
          <input class="input" v-model="nickname" :placeholder="nicknamePlaceholder" placeholder-class="placeholder" />
        </view>
        <view class="field">
          <view class="label"><text>邮箱</text></view>
          <input class="input" v-model="email" :placeholder="emailPlaceholder" placeholder-class="placeholder" />
        </view>
        <button class="btn btn-block" style="margin-bottom: 22rpx" @click="saveProfile">保存资料</button>

        <view class="field">
          <view class="label"><text>原密码</text></view>
          <input class="input" v-model="oldPass" password placeholder="••••••" placeholder-class="placeholder" />
        </view>
        <view class="field">
          <view class="label"><text>新密码</text></view>
          <input class="input" v-model="newPass" password placeholder="至少 6 位" placeholder-class="placeholder" />
        </view>
        <button class="btn btn-primary btn-block" @click="changePass">修改密码</button>
      </view>

      <button class="btn btn-danger btn-block" style="margin-top: 10rpx" @click="logout">退出平台后台</button>
    </template>
  </PfPage>
</template>

<script setup>
import { useNavTheme } from '@/utils/theme.js'
import { ref, computed, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import PfPage from '@/components/PfPage.vue'
import { platformMe, platformLogout, platformPatchMe, platformPassword } from '@/utils/platform-api.js'
import { pstore, isPlatformLogin, clearPlatformAuth } from '@/utils/pstore.js'
import { isLogin } from '@/utils/store.js'
import { confirm, toast, toStr, toObj } from '@/utils/format.js'

const me = ref(null)
const nickname = ref('')
const email = ref('')
const oldPass = ref('')
const newPass = ref('')

const disName = computed(() => {
  const m = me.value
  if (m == null) return ''
  const n = toStr(m['nickname'])
  return n != '' ? n : toStr(m['username'])
})

const avatarChar = computed(() => {
  const n = disName.value
  return n != '' ? n.slice(0, 1).toUpperCase() : '?'
})

const username = computed(() => {
  const m = me.value
  return m == null ? '' : toStr(m['username'])
})

const roleText = computed(() => {
  const m = me.value
  return m == null ? '' : (toStr(m['role']) == 'owner' ? '超级管理员' : '运营')
})

const roleBadge = computed(() => {
  const m = me.value
  return m == null ? '' : (toStr(m['role']) == 'owner' ? 'badge-accent' : '')
})

const roleShort = computed(() => {
  const m = me.value
  return m == null ? '' : (toStr(m['role']) == 'owner' ? 'OWNER' : 'SUPPORT')
})

const emailText = computed(() => {
  const m = me.value
  if (m == null) return '—'
  const v = toStr(m['email'])
  return v != '' ? v : '—'
})

const lastLoginText = computed(() => {
  const m = me.value
  if (m == null) return '—'
  const v = toStr(m['last_login_at'])
  return v != '' ? v : '—'
})

const lastLoginIpText = computed(() => {
  const m = me.value
  if (m == null) return '—'
  const v = toStr(m['last_login_ip'])
  return v != '' ? v : '—'
})

const nicknamePlaceholder = computed(() => {
  const m = me.value
  const n = m == null ? '' : toStr(m['nickname'])
  return n != '' ? n : '未设置'
})

const emailPlaceholder = computed(() => {
  const m = me.value
  const e = m == null ? '' : toStr(m['email'])
  return e != '' ? e : '未设置'
})

watch(me, (v) => {
  if (v == null) return
  nickname.value = toStr(v['nickname'])
  email.value = toStr(v['email'])
})

async function load() {
  if (!isPlatformLogin()) return
  try {
    const r = await platformMe()
    const admin = toObj(r['admin'])
    me.value = admin
    pstore.admin = admin
  } catch (e) {}
}

async function saveProfile() {
  const m = me.value
  if (m == null) return
  try {
    const r = await platformPatchMe({ id: m['id'], nickname: nickname.value, email: email.value })
    const adminAny = r['admin']
    if (adminAny != null) me.value = toObj(adminAny)
    toast('已保存')
  } catch (e) {}
}

async function changePass() {
  if (newPass.value.length < 6) return toast('新密码不能少于 6 位')
  try {
    await platformPassword(oldPass.value, newPass.value)
    toast('密码已修改')
    oldPass.value = ''
    newPass.value = ''
  } catch (e) {}
}

async function logout() {
  if (!(await confirm('退出后需要重新登录平台后台', '退出'))) return
  try {
    await platformLogout()
  } catch (e) {}
  clearPlatformAuth()
  /* admin 这类账号是从站长端直连进来的，站长登录态还在：退回站长后台，别逼他重登 */
  if (isLogin()) {
    uni.reLaunch({ url: '/pages/mine/mine' })
    return
  }
  uni.reLaunch({ url: '/pages/platform/login' })
}

function go(url) { uni.navigateTo({ url: url }) }

onShow(() => {
  load()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.me-avatar {
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  background-color: #131a30;
  color: #e7ebf4;
  font-size: 38rpx;
  font-weight: 700;
  position: relative;
}

.me-name {
  font-size: 34rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
}

.kv {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 12rpx 0;
  font-size: 25rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.kv .k {
  color: #9a9e90;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  font-size: 22rpx;
  letter-spacing: 0.8rpx;
}

.cellrow {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  height: 88rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.idx {
  font-size: 20rpx;
  color: #0eb58a;
  letter-spacing: 1rpx;
}
</style>
