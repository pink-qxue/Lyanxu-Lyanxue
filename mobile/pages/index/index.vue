<template>
  <view class="page">
    <!-- 顶部信号条 -->
    <view class="hero">
      <view class="row between">
        <view>
          <view class="brand">澜枢 · 涟雪云</view>
          <view class="tiny faint mono" style="letter-spacing: 2rpx">LYANXU LYANXUE / NODE-RELAY</view>
        </view>
        <view class="badge" :class="online ? 'badge-ok' : 'badge-warn'">
          {{ online ? '● ONLINE' : '○ OFFLINE' }}
        </view>
      </view>
      <view class="hero-line"></view>
      <view class="row between tiny mono faint">
        <text>APPID {{ appid }}</text>
        <text>{{ clock }}</text>
      </view>
    </view>

    <!-- 账户 -->
    <view class="card">
      <template v-if="profile">
        <view class="row between">
          <view>
            <view class="label">金币余额 / COIN</view>
            <view class="big-num">{{ profile.coin || 0 }}</view>
          </view>
          <view style="text-align: right">
            <view class="badge" :class="profile.vip === 'true' ? 'badge-accent' : ''">
              {{ profile.vip === 'true' ? '会员 · ' + vipDays + ' 天' : '普通用户' }}
            </view>
            <view class="tiny faint" style="margin-top: 10rpx">{{ profile.name || profile.username }}</view>
          </view>
        </view>
        <view class="divider"></view>
        <view class="row" style="gap: 16rpx">
          <button class="btn btn-primary grow" :class="{ 'btn-disabled': signed }" :disabled="signed || signing" @click="doSign">
            {{ signed ? '今日已签到' : signing ? '签到中…' : '签到领金币' }}
          </button>
          <button class="btn btn-ghost" style="width: 190rpx" @click="go('/pages/redeem/redeem')">卡密兑换</button>
        </view>
      </template>
      <template v-else>
        <view class="label">当前未登录</view>
        <view class="small muted" style="margin-bottom: 24rpx">登录后可签到领金币、兑换卡密、购买商品</view>
        <view class="row" style="gap: 16rpx">
          <button class="btn btn-primary grow" @click="go('/pages/login/login')">立即登录</button>
          <button class="btn grow" @click="go('/pages/register/register')">注册账号</button>
        </view>
      </template>
    </view>

    <!-- 公告 -->
    <view class="card">
      <view class="card-hd">
        <view class="card-title">公告 / NOTICE</view>
        <text class="tiny faint">{{ noticeTime }}</text>
      </view>
      <view v-if="!notice" class="small faint">暂无公告</view>
      <template v-else>
        <view class="notice-body" :class="{ collapsed: !noticeOpen && notice.length > 90 }">{{ notice }}</view>
        <view v-if="notice.length > 90" class="tiny" style="color: #ff5a1f; margin-top: 12rpx" @click="noticeOpen = !noticeOpen">
          {{ noticeOpen ? '收起' : '展开全文' }}
        </view>
      </template>
    </view>

    <!-- 数据 -->
    <view class="card">
      <view class="card-hd">
        <view class="card-title">数据概览 / TELEMETRY</view>
        <text class="tiny faint mono">LIVE</text>
      </view>
      <view class="grid-2">
        <view class="cell stat">
          <view class="stat-num mono">{{ stats.user || 0 }}</view>
          <view class="tiny faint">用户总数</view>
        </view>
        <view class="cell stat">
          <view class="stat-num mono">{{ stats.daystart || 0 }}</view>
          <view class="tiny faint">今日启动</view>
        </view>
        <view class="cell stat">
          <view class="stat-num mono">{{ stats.sign || 0 }}</view>
          <view class="tiny faint">今日签到</view>
        </view>
        <view class="cell stat">
          <view class="stat-num mono">{{ stats.monthlyregistration || 0 }}</view>
          <view class="tiny faint">本月注册</view>
        </view>
      </view>
    </view>

    <!-- 入口 -->
    <view class="card">
      <view class="card-hd"><view class="card-title">功能 / MODULES</view></view>
      <view class="grid-2">
        <view v-for="m in modules" :key="m.path" class="cell module" @click="goModule(m)">
          <view class="module-icon mono">{{ m.code }}</view>
          <view class="module-name">{{ m.name }}</view>
          <view class="tiny faint">{{ m.desc }}</view>
        </view>
      </view>
    </view>

    <!-- 版本 -->
    <view class="card" v-if="release.edition">
      <view class="card-hd">
        <view class="card-title">最新版本</view>
        <view class="badge badge-ok">{{ release.edition }}</view>
      </view>
      <view class="small muted" style="white-space: pre-wrap">{{ release.content || '暂无更新说明' }}</view>
      <view class="row" style="gap: 16rpx; margin-top: 20rpx" v-if="release.link">
        <button class="btn btn-sm grow" @click="copyText(release.link)">复制下载地址</button>
      </view>
    </view>

    <view class="footer mono tiny faint">POWERED BY LYANXU RELAY · NODE 24/7</view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { APP } from '@/config.js'
import { request } from '@/utils/request.js'
import { store, saveProfile, isLogin } from '@/utils/store.js'
import { refreshProfile } from '@/utils/api.js'
import { toastOk, copy, daysLeft, datetime } from '@/utils/format.js'

const appid = APP.appid
const profile = computed(() => store.profile)
const vipDays = computed(() => daysLeft(profile.value?.viptime))
const signed = computed(() => profile.value?.sign === 'true')
const signing = ref(false)
const online = ref(false)
const notice = ref('')
const noticeTime = ref('')
const noticeOpen = ref(false)
const stats = ref({})
const release = ref({})
const clock = ref('')

const modules = [
  { code: '01', name: '卡密兑换', desc: '金币 / 会员', path: '/pages/redeem/redeem' },
  { code: '02', name: '商城', desc: '金币消费', path: '/pages/shop/list', tab: true },
  { code: '03', name: '文档', desc: '使用说明', path: '/pages/docs/list', tab: true },
  { code: '04', name: '意见反馈', desc: '问题上报', path: '/pages/feedback/feedback' },
]

function tickClock() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  clock.value = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function go(url) {
  uni.navigateTo({ url })
}

function goModule(m) {
  if (m.path === '/pages/feedback/feedback' && !isLogin()) {
    return go('/pages/login/login')
  }
  if (m.tab) return uni.switchTab({ url: m.path })
  go(m.path)
}

function copyText(t) {
  copy(t)
}

async function loadNotice() {
  try {
    const r = await request('/api/notice_obtain', {}, { auth: false, silent: true })
    notice.value = r.content || ''
    if (r.content) noticeTime.value = datetime(Math.floor(Date.now() / 1000))
    online.value = true
  } catch (e) {
    online.value = false
  }
}

async function loadStats() {
  try {
    const r = await request('/api/statistics_obtain', {}, { auth: false, silent: true })
    stats.value = r
    online.value = true
  } catch (e) {}
}

async function loadRelease() {
  try {
    release.value = await request('/api/update_obtain', {}, { auth: false, silent: true })
  } catch (e) {}
}

async function doSign() {
  if (!isLogin()) return go('/pages/login/login')
  const before = Number(profile.value?.coin || 0)
  signing.value = true
  try {
    const r = await request('/api/user_api_sign', {}, { loading: true, loadingText: '签到中' })
    const gain = Number(r.coin || 0) - before
    saveProfile({ coin: r.coin, sign: 'true' })
    toastOk(gain > 0 ? `签到成功 +${gain} 金币` : '签到成功')
    await refreshProfile()
  } catch (e) {
    if (/已经签到/.test(e?.msg || '')) {
      saveProfile({ sign: 'true' })
    }
  } finally {
    signing.value = false
  }
}

async function loadAll() {
  tickClock()
  await Promise.all([loadNotice(), loadStats(), loadRelease()])
  await refreshProfile()
}

onMounted(loadAll)
onShow(() => {
  tickClock()
  refreshProfile()
})
onPullDownRefresh(async () => {
  await loadAll()
  uni.stopPullDownRefresh()
})
</script>

<style scoped>
.hero {
  padding: 26rpx 26rpx 20rpx;
  background: #fff;
  border: 1rpx solid #e3e0d7;
  border-radius: 12rpx;
  margin-bottom: 20rpx;
}

.brand {
  font-size: 38rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
}

.hero-line {
  height: 2rpx;
  background: linear-gradient(90deg, #ff5a1f 0%, #ff5a1f 18%, #e3e0d7 18%, #e3e0d7 100%);
  margin: 20rpx 0 14rpx;
}

.notice-body {
  font-size: 27rpx;
  line-height: 1.75;
  white-space: pre-wrap;
  color: #2b2d30;
}

.notice-body.collapsed {
  max-height: 220rpx;
  overflow: hidden;
  mask-image: linear-gradient(180deg, #000 60%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, #000 60%, transparent 100%);
}

.stat {
  background: #fbfaf7;
  border: 1rpx solid #eeebe2;
  border-radius: 10rpx;
  padding: 18rpx 20rpx;
}

.stat-num {
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.2;
}

.module {
  background: #fbfaf7;
  border: 1rpx solid #eeebe2;
  border-radius: 10rpx;
  padding: 20rpx;
}

.module-icon {
  font-size: 22rpx;
  color: #ff5a1f;
  letter-spacing: 2rpx;
}

.module-name {
  font-size: 28rpx;
  font-weight: 600;
  margin: 6rpx 0 2rpx;
}

.footer {
  text-align: center;
  padding: 30rpx 0 10rpx;
  letter-spacing: 1rpx;
}
</style>
