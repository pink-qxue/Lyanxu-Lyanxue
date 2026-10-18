<template>
  <view class="page">
    <!-- 顶部信号条 -->
    <view class="hero">
      <view class="row between">
        <view class="grow">
          <view class="brand">澜枢 · 涟雪云</view>
          <view class="tiny mono faint" style="letter-spacing: 2rpx">STATION MASTER / CONSOLE</view>
        </view>
        <view class="badge" :class="logged ? 'badge-ok' : 'badge-warn'">
          {{ logged ? '● LINKED' : '○ 未登录' }}
        </view>
      </view>
      <view class="hero-line"></view>
      <view class="row between tiny mono faint">
        <text class="ellipsis" style="max-width: 60%">APPID {{ appid || '—' }}</text>
        <text>{{ clock }}</text>
      </view>
    </view>

    <!-- 未登录 -->
    <view class="card" v-if="!logged">
      <view class="label">当前未登录</view>
      <view class="small muted" style="margin-bottom: 24rpx">用站长账号登录后，才能在手机上管理用户、卡密与商品。</view>
      <view class="row gap">
        <button class="btn btn-primary grow" @click="go('/pages/login/login')">立即登录</button>
        <button class="btn grow" @click="go('/pages/register/register')">注册站长</button>
      </view>
    </view>

    <template v-else>
      <!-- 当前应用 / 无应用引导 -->
      <view class="card" v-if="!appid">
        <view class="card-hd">
          <view class="card-title">还没有应用</view>
          <view class="badge badge-warn">需创建</view>
        </view>
        <view class="small muted" style="margin-bottom: 22rpx">
          管理用户、卡密、商品前必须先有一个应用。创建后把 appid 填进 App 即可接入。
        </view>
        <button class="btn btn-primary btn-block" @click="go('/pages/mine/mine')">去新建应用</button>
      </view>

      <template v-else>
        <!-- 当前应用 -->
        <view class="card app-card">
          <view class="row between">
            <view class="grow">
              <view class="label">当前应用 / APP</view>
              <view class="app-name ellipsis">{{ appName }}</view>
              <view class="tiny mono faint" style="margin-top: 6rpx">{{ appid }}</view>
            </view>
            <button class="btn btn-sm btn-ghost" @click="go('/pages/mine/mine')">切换</button>
          </view>
        </view>

        <!-- 核心指标 -->
        <view class="card">
          <view class="card-hd">
            <view class="card-title">数据概览 / TELEMETRY</view>
            <text class="tiny faint mono">{{ loading ? '…' : 'LIVE' }}</text>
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
              <view class="stat-num mono">{{ stats.dayregister || 0 }}</view>
              <view class="tiny faint">今日注册</view>
            </view>
            <view class="cell stat">
              <view class="stat-num mono">{{ stats.sign || 0 }}</view>
              <view class="tiny faint">今日签到</view>
            </view>
            <view class="cell stat">
              <view class="stat-num mono">{{ stats.monthlyregistration || 0 }}</view>
              <view class="tiny faint">本月注册</view>
            </view>
            <view class="cell stat">
              <view class="stat-num mono">{{ stats.orders || 0 }}</view>
              <view class="tiny faint">累计订单</view>
            </view>
          </view>
        </view>

        <!-- 趋势 -->
        <view class="card">
          <view class="card-hd">
            <view class="card-title">本月启动趋势 / TRAFFIC</view>
            <view class="seg-mini">
              <text
                v-for="t in trendTypes"
                :key="t.key"
                class="seg-mini-item"
                :class="{ on: trendType === t.key }"
                @click="switchTrend(t.key)"
              >
                {{ t.name }}
              </text>
            </view>
          </view>
          <view v-if="!trend.length" class="empty" style="padding: 30rpx 0">暂无数据</view>
          <view v-else class="chart">
            <view class="chart-bars">
              <view v-for="(p, i) in trend" :key="i" class="bar-wrap">
                <view class="bar" :style="{ height: barHeight(p.data) }"></view>
              </view>
            </view>
            <view class="row between tiny faint mono" style="margin-top: 12rpx">
              <text>{{ trend[0]?.time?.slice(5) }}</text>
              <text>峰值 {{ trendMax }}</text>
              <text>{{ trend[trend.length - 1]?.time?.slice(5) }}</text>
            </view>
          </view>
        </view>

        <!-- 待处理 -->
        <view class="card" v-if="pendingList.length">
          <view class="card-hd">
            <view class="card-title">待处理反馈</view>
            <text class="tiny" style="color: #ff5a1f" @click="go('/pages/feedback/list')">全部 {{ stats.feedback_pending || 0 }} ›</text>
          </view>
          <view v-for="f in pendingList" :key="f.id" class="fb-item" @click="go('/pages/feedback/list')">
            <view class="row between">
              <text class="small strong ellipsis grow">{{ f.user || '匿名用户' }}</text>
              <text class="tiny faint mono">{{ dt(f.time) }}</text>
            </view>
            <view class="small muted fb-body">{{ f.content }}</view>
          </view>
        </view>

        <!-- 快捷入口 -->
        <view class="card">
          <view class="card-hd"><view class="card-title">管理 / MODULES</view></view>
          <view class="grid-2">
            <view class="cell module" @click="switchTab('/pages/users/list')">
              <view class="module-icon mono">01</view>
              <view class="module-name">用户管理</view>
              <view class="tiny faint">搜索 · 改币 · 封禁</view>
            </view>
            <view class="cell module" @click="switchTab('/pages/redeem/list')">
              <view class="module-icon mono">02</view>
              <view class="module-name">卡密生成</view>
              <view class="tiny faint">批量出卡 · 作废</view>
            </view>
            <view class="cell module" @click="switchTab('/pages/shop/list')">
              <view class="module-icon mono">03</view>
              <view class="module-name">商品管理</view>
              <view class="tiny faint">上下架 · 库存</view>
            </view>
            <view class="cell module" @click="go('/pages/feedback/list')">
              <view class="module-icon mono">04</view>
              <view class="module-name">意见反馈</view>
              <view class="tiny faint">待处理 {{ stats.feedback_pending || 0 }}</view>
            </view>
          </view>
        </view>
      </template>
    </template>

    <view class="footer">POWERED BY LYANXU RELAY · NODE 24/7</view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { store, isLogin, currentApp, currentAppName } from '@/utils/store.js'
import { statistics, statisticsDetails, feedbackList } from '@/utils/api.js'
import { datetime } from '@/utils/format.js'

const logged = computed(() => isLogin())
const appid = computed(() => store.appid)
const appName = computed(() => currentAppName())

const stats = ref({})
const trend = ref([])
const trendType = ref('monthstart')
const pendingList = ref([])
const loading = ref(false)
const clock = ref('')

const trendTypes = [
  { key: 'monthstart', name: '启动' },
  { key: 'dayregister', name: '注册' },
]

const trendMax = computed(() => trend.value.reduce((n, p) => Math.max(n, Number(p.data) || 0), 0))

function barHeight(d) {
  const max = trendMax.value || 1
  const h = 16 + (Number(d) / max) * 96
  return `${Math.max(4, Math.round(h))}rpx`
}

function dt(ts) {
  return datetime(ts).slice(5, 16)
}

function tickClock() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  clock.value = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function go(url) {
  uni.navigateTo({ url })
}

function switchTab(url) {
  uni.switchTab({ url })
}

async function loadStats() {
  if (!logged.value || !appid.value) return
  loading.value = true
  try {
    stats.value = await statistics()
  } catch (e) {}
  loading.value = false
}

async function loadTrend() {
  if (!logged.value || !appid.value) return
  try {
    const r = await statisticsDetails(trendType.value)
    trend.value = (r.list || []).slice(-31)
  } catch (e) {
    trend.value = []
  }
}

async function loadPending() {
  if (!logged.value || !appid.value) return
  try {
    const r = await feedbackList()
    pendingList.value = (r.list || []).filter((f) => f.status === 'pending').slice(0, 3)
  } catch (e) {
    pendingList.value = []
  }
}

function switchTrend(key) {
  if (trendType.value === key) return
  trendType.value = key
  loadTrend()
}

async function refreshAll() {
  tickClock()
  await Promise.all([loadStats(), loadTrend(), loadPending()])
  uni.stopPullDownRefresh()
}

onShow(refreshAll)
onPullDownRefresh(refreshAll)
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

.app-card {
  background: linear-gradient(135deg, #fff 0%, #fff9f6 100%);
  border-color: #ffd8c7;
}

.app-name {
  font-size: 32rpx;
  font-weight: 700;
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

.seg-mini {
  display: flex;
  gap: 8rpx;
}

.seg-mini-item {
  font-size: 22rpx;
  color: #8a8d91;
  padding: 4rpx 16rpx;
  border-radius: 6rpx;
  border: 1rpx solid #e3e0d7;
}

.seg-mini-item.on {
  color: #d0450f;
  border-color: #ffd8c7;
  background: #fff2ea;
}

.chart {
  padding-top: 8rpx;
}

.chart-bars {
  display: flex;
  align-items: flex-end;
  gap: 4rpx;
  height: 130rpx;
  padding: 0 2rpx;
  border-bottom: 1rpx solid #eeebe2;
}

.bar-wrap {
  flex: 1;
  display: flex;
  align-items: flex-end;
  min-width: 0;
}

.bar {
  width: 100%;
  background: linear-gradient(180deg, #ff5a1f 0%, #ffb08a 100%);
  border-radius: 3rpx 3rpx 0 0;
  min-height: 4rpx;
}

.fb-item {
  padding: 18rpx 0;
  border-bottom: 1rpx solid #f1eee6;
}

.fb-item:last-child {
  border-bottom: none;
}

.fb-body {
  margin-top: 6rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
