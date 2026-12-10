<template>
  <PfPage active="home" title="平台概览" subtitle="PLATFORM / OVERVIEW">
    <view v-if="loading && !data" class="empty"><text>LOADING…</text></view>

    <template v-else-if="data">
      <!-- 冻结告警 -->
      <view v-if="appsFrozen > 0" class="alert" @click="toApps" hover-class="hov">
        <text class="alert-tag mono">ALERT</text>
        <text class="grow small">{{ appsFrozen }} 个应用处于冻结状态，终端用户已被拒绝访问</text>
        <text class="mono faint">›</text>
      </view>

      <!-- 核心指标 -->
      <view class="card">
        <view class="card-hd">
          <view class="card-title"><text>全站指标 / TELEMETRY</text></view>
          <text class="tiny faint mono">LIVE</text>
        </view>
        <view class="grid-2">
          <view class="cell-box" v-for="m in metrics" :key="m.k">
            <view class="metric-num mono" :class="{ hot: toNum(m.v) > 0 && m.hot }"><text>{{ m.v }}</text></view>
            <view class="tiny faint" style="margin-top: 4rpx"><text>{{ m.k }}</text></view>
          </view>
        </view>
      </view>

      <!-- 14 天新增趋势 -->
      <view class="card">
        <view class="card-hd">
          <view class="card-title"><text>近 14 天新增 / TREND</text></view>
          <view class="legend">
            <text class="lg-dot a"></text><text class="tiny faint">站长</text>
            <text class="lg-dot b"></text><text class="tiny faint">用户</text>
          </view>
        </view>
        <view class="chart">
          <view class="cols">
            <view v-for="(d, i) in trend.days" :key="d" class="col">
              <view class="pairs">
                <view class="bar a" :style="{ height: barH(trend.bosses[i]) }"></view>
                <view class="bar b" :style="{ height: barH(trend.users[i]) }"></view>
              </view>
              <text class="col-lb mono">{{ d }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 应用数排行 -->
      <view class="card">
        <view class="card-hd">
          <view class="card-title"><text>应用数排行 / TOP</text></view>
          <text class="tiny faint mono">{{ topBoss.length }} 位</text>
        </view>
        <view v-for="(b, i) in topBoss" :key="b.id" class="rank-row">
          <text class="rank-idx mono">{{ pad2(i + 1) }}</text>
          <text class="rank-name ellipsis">{{ b.username }}</text>
          <view class="rank-bar"><view class="rank-fill" :style="{ width: pct(b.apps) }"></view></view>
          <text class="rank-num mono">{{ b.apps }}</text>
        </view>
        <view v-if="!topBoss.length" class="empty" style="padding: 30rpx 0"><text>暂无站长</text></view>
      </view>

      <!-- 最新站长 -->
      <view class="card">
        <view class="card-hd">
          <view class="card-title"><text>最新站长 / NEW BOSS</text></view>
          <text class="tiny faint mono" @click="toBosses">全部 ›</text>
        </view>
        <view v-for="b in latestBoss" :key="b.id" class="feed-row">
          <view class="feed-avatar mono"><text>{{ initial(b.username) }}</text></view>
          <view class="grow">
            <view class="small strong ellipsis"><text>{{ b.username }}</text></view>
            <view class="tiny faint mono"><text>{{ orText(b.email, '未填邮箱') }}</text></view>
          </view>
          <view class="badge" :class="b.status === 'disabled' ? 'badge-danger' : 'badge-ok'"><text>
            {{ b.status === 'disabled' ? '禁用' : '正常' }}
          </text></view>
        </view>
        <view v-if="!latestBoss.length" class="empty" style="padding: 30rpx 0"><text>暂无</text></view>
      </view>

      <!-- 最新应用 -->
      <view class="card">
        <view class="card-hd">
          <view class="card-title"><text>最新应用 / NEW APP</text></view>
          <text class="tiny faint mono" @click="toApps">全部 ›</text>
        </view>
        <view v-for="a in latestApps" :key="a.id" class="feed-row">
          <view class="feed-avatar mono" :class="{ frozen: a.status === 'frozen' }"><text>
            {{ initial(a.name) }}
          </text></view>
          <view class="grow">
            <view class="small strong ellipsis"><text>{{ a.name }}</text></view>
            <view class="tiny faint mono"><text>{{ a.appid }}</text></view>
          </view>
          <view class="badge" :class="a.status === 'frozen' ? 'badge-danger' : ''"><text>
            {{ a.status === 'frozen' ? '冻结' : '正常' }}
          </text></view>
        </view>
        <view v-if="!latestApps.length" class="empty" style="padding: 30rpx 0"><text>暂无</text></view>
      </view>
    </template>
  </PfPage>
</template>

<script setup>
import { useNavTheme } from '@/utils/theme.js'
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PfPage from '@/components/PfPage.vue'
import { platformOverview } from '@/utils/platform-api.js'
import { isPlatformLogin } from '@/utils/pstore.js'
import { toNum as _toNum, toObj, toArr, toList, orText as _orText, initial as _initial } from '@/utils/format.js'

function toNum(v) { return _toNum(v) }
function orText(v, def) { return _orText(v, def) }
function initial(v) { return _initial(v) }

function pad2(n) {
  return n < 10 ? '0' + n.toString() : n.toString()
}

const data = ref(null)
const loading = ref(false)

function body() {
  if (data.value == null) return {}
  return data.value
}

const stats = computed(() => toObj(body()['stats']))
const appsFrozen = computed(() => toNum(toObj(body()['stats'])['apps_frozen']))

const topBoss = computed(() => toArr(body()['top_boss']))
const latestBoss = computed(() => toArr(body()['latest_boss']))
const latestApps = computed(() => toArr(body()['latest_apps']))

const trend = computed(() => {
  const t = toObj(body()['trend'])
  return {
    days: toList(t['days']),
    bosses: toList(t['bosses']),
    users: toList(t['users']),
  }
})

const metrics = computed(() => {
  const s = stats.value
  const list = [
    { k: '站长', v: toNum(s['bosses']).toString(), hot: false },
    { k: '今日新增站长', v: toNum(s['bosses_today']).toString(), hot: true },
    { k: '应用', v: toNum(s['apps']).toString(), hot: false },
    { k: '冻结应用', v: toNum(s['apps_frozen']).toString(), hot: true },
    { k: '终端用户', v: toNum(s['users']).toString(), hot: false },
    { k: '今日新增用户', v: toNum(s['users_today']).toString(), hot: true },
    { k: '金币总量', v: toNum(s['coins']).toString(), hot: false },
    { k: '会员收入', v: '¥' + toNum(s['revenue']).toString(), hot: false },
  ]
  return list
})

const maxBar = computed(() => {
  let mx = 1
  const t = trend.value
  t.bosses.forEach((x) => {
    const n = toNum(x)
    if (n > mx) mx = n
  })
  t.users.forEach((x) => {
    const n = toNum(x)
    if (n > mx) mx = n
  })
  return mx
})

function barH(v) {
  const h = Math.max(3, toNum(v) / maxBar.value * 120)
  return h.toString() + 'rpx'
}

const maxApps = computed(() => {
  let mx = 1
  const arr = toList(body()['top_boss'])
  arr.forEach((b) => {
    const n = toNum(toObj(b)['apps'])
    if (n > mx) mx = n
  })
  return mx
})

function pct(n) {
  const p = Math.round(toNum(n) / maxApps.value * 100)
  return p.toString() + '%'
}

async function load() {
  if (!isPlatformLogin()) return
  loading.value = true
  try {
    const r = await platformOverview()
    data.value = r
  } catch (e) {
  } finally {
    loading.value = false
  }
}

onShow(() => {
  load()
})

onPullDownRefresh(() => {
  load().then(() => {
    uni.stopPullDownRefresh()
  })
})

const toApps = () => uni.reLaunch({ url: '/pages/platform/apps' })
const toBosses = () => uni.reLaunch({ url: '/pages/platform/bosses' })

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.alert {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 18rpx 20rpx;
  margin-bottom: 18rpx;
  border: 1rpx solid rgba(138, 90, 0, 0.45);
  background-color: rgba(138, 90, 0, 0.08);
}

.alert-tag {
  font-size: 19rpx;
  letter-spacing: 1.4rpx;
  color: #8a5a00;
  border: 1rpx solid rgba(138, 90, 0, 0.5);
  padding: 2rpx 8rpx;
  flex-shrink: 0;
}

.metric-num {
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.5rpx;
}

.metric-num.hot {
  color: #0eb58a;
}

.legend {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.lg-dot {
  width: 12rpx;
  height: 12rpx;
  display: flex;
}

.lg-dot.a {
  background-color: #0eb58a;
}

.lg-dot.b {
  background-color: #9a9e90;
}

.chart {
  padding-top: 6rpx;
}

.cols {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  height: 170rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.12);
}

.col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  min-width: 0;
}

.pairs {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  height: 128rpx;
}

.bar {
  width: 5rpx;
  border-radius: 0;
}

.bar.a {
  background-color: #0eb58a;
}

.bar.b {
  background-color: #9a9e90;
}

.col-lb {
  font-size: 15rpx;
  color: #9a9e90;
  margin-top: 8rpx;
  white-space: nowrap;
  transform: scale(0.9);
}

.rank-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 12rpx 0;
}

.rank-idx {
  font-size: 20rpx;
  color: #9a9e90;
  width: 32rpx;
  flex-shrink: 0;
}

.rank-name {
  width: 150rpx;
  font-size: 25rpx;
  flex-shrink: 0;
}

.rank-bar {
  flex: 1;
  height: 8rpx;
  background-color: rgba(20, 22, 15, 0.12);
  overflow: hidden;
}

.rank-fill {
  height: 100%;
  background-color: #0eb58a;
}

.rank-num {
  width: 40rpx;
  text-align: right;
  font-size: 23rpx;
  color: #6b6f62;
}

.feed-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 14rpx 0;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.feed-avatar {
  width: 60rpx;
  height: 60rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  background-color: rgba(14, 181, 138, 0.1);
  color: #0eb58a;
  font-weight: 700;
  font-size: 24rpx;
  border: 1rpx solid rgba(14, 181, 138, 0.4);
}

.feed-avatar.frozen {
  background-color: rgba(165, 31, 31, 0.08);
  color: #a51f1f;
  border-color: rgba(165, 31, 31, 0.4);
}
</style>
