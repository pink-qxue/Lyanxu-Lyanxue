<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll page-anim" :class="{ 'page-in': entered }" scroll-y :show-scrollbar="false">
      <view class="page">
        <!-- 顶栏：日期 + 问候 + 头像 -->
        <view class="top">
          <view class="grow">
            <view class="date"><text>{{ dateLine }}</text></view>
            <view class="hello"><text>{{ greeting }}，站长</text></view>
          </view>
          <view class="orb">
            <image v-if="adminQq != ''" class="orb-img" :src="qqAvatar" mode="aspectFill" />
            <text v-else class="orb-ch">{{ adminInitial }}</text>
          </view>
        </view>

        <!-- 应用主卡：深蓝渐变 + 薄荷绿状态 -->
        <view class="hero-card" v-if="appid != ''">
          <view class="row">
            <view class="hero-ic"><text>云</text></view>
            <view class="grow" style="margin-left: 18rpx">
              <view class="hero-name ellipsis"><text>{{ appName != '' ? appName : '未命名应用' }}</text></view>
              <view class="hero-sub"><text>{{ appid }} · 已接入</text></view>
            </view>
            <view class="hero-pill"><text>运行中</text></view>
          </view>
          <view class="hero-bar"><view class="hero-bar-in"></view></view>
          <view class="row between hero-foot">
            <text class="hero-foot-t">应用状态</text>
            <text class="hero-foot-t mint">已连接 · 数据同步正常</text>
          </view>
        </view>

        <!-- 还没有应用 -->
        <view class="card" v-else>
          <view class="hello md"><text>还没有应用</text></view>
          <view class="small muted" style="margin-bottom: 22rpx"><text>
            管理用户、卡密、商品前必须先有一个应用。创建后把 appid 填进 App 即可接入。
          </text></view>
          <button class="btn btn-primary btn-block" @click="gotoMine">去新建应用</button>
        </view>

        <!-- 双数据块 -->
        <view class="grid-2">
          <view class="cell cell-box">
            <view class="row between">
              <view class="grow">
                <view class="tile-label"><text>今日启动</text></view>
                <view class="tile-num"><text>{{ toNum(stats.daystart) }}</text></view>
              </view>
              <view class="tile-ic mint"><text>启</text></view>
            </view>
          </view>
          <view class="cell cell-box">
            <view class="row between">
              <view class="grow">
                <view class="tile-label"><text>今日注册</text></view>
                <view class="tile-num"><text>{{ toNum(stats.dayregister) }}</text></view>
              </view>
              <view class="tile-ic blue"><text>注</text></view>
            </view>
          </view>
        </view>

        <!-- 大数字卡：累计订单 -->
        <view class="big-card">
          <view class="row between">
            <view class="big-label"><text>累计订单 / ALL TIME</text></view>
            <view class="up-pill"><text>↑ 本月注册 {{ toNum(stats.monthlyregistration) }}</text></view>
          </view>
          <view class="big-val"><text>{{ toNum(stats.orders) }}</text></view>
          <view class="row between big-foot">
            <text class="big-foot-t">用户总数 {{ toNum(stats.user) }}</text>
            <text class="big-foot-t">今日签到 {{ toNum(stats.sign) }}</text>
          </view>
        </view>

        <!-- 快捷操作 -->
        <view class="sec-hd">
          <text class="sec-title">快捷操作</text>
          <text class="sec-more" @click="gotoMine">全部 ›</text>
        </view>
        <view class="qa-row">
          <view class="qa" @click="switchTab('/pages/users/list')" hover-class="hov">
            <view class="qa-ic mint"><text>人</text></view>
            <text class="qa-t">用户管理</text>
          </view>
          <view class="qa" @click="switchTab('/pages/redeem/list')" hover-class="hov">
            <view class="qa-ic blue"><text>卡</text></view>
            <text class="qa-t">卡密生成</text>
          </view>
          <view class="qa" @click="switchTab('/pages/shop/list')" hover-class="hov">
            <view class="qa-ic purple"><text>品</text></view>
            <text class="qa-t">商品管理</text>
          </view>
          <view class="qa" @click="go('/pages/feedback/list')" hover-class="hov">
            <view class="qa-ic amber"><text>馈</text></view>
            <text class="qa-t">意见反馈</text>
          </view>
        </view>

        <!-- 待处理反馈 -->
        <view class="card" v-if="pendingList.length">
          <view class="card-hd">
            <view class="card-title"><text>待处理反馈</text></view>
            <text class="badge badge-accent" @click="go('/pages/feedback/list')"><text>全部 {{ toNum(stats.feedback_pending) }} ›</text></text>
          </view>
          <view v-for="f in pendingList" :key="f.id" class="li" @click="go('/pages/feedback/list')" hover-class="hov" style="padding-left: 0; padding-right: 0">
            <view class="grow">
              <view class="row between">
                <text class="li-title ellipsis grow">{{ orText(f.user, '匿名用户') }}</text>
                <text class="tiny faint mono" style="margin-left: 12rpx">{{ dt(f.time) }}</text>
              </view>
              <view class="small muted" style="margin-top: 4rpx"><text>{{ f.content }}</text></view>
            </view>
          </view>
        </view>

        <!-- 最近动态：站长社区 -->
        <view class="sec-hd">
          <text class="sec-title">最近动态</text>
          <text class="sec-more" @click="go('/pages/community/square')">查看全部 ›</text>
        </view>
        <view class="card" style="margin-bottom: 0">
          <view v-if="sqLoading && !sqPosts.length" class="empty" style="padding: 26rpx 0"><text>读取中…</text></view>

          <template v-else-if="sqPosts.length">
            <view v-for="(p, i) in sqPosts" :key="p.id" class="li" @click="openSquare(p)" hover-class="hov" style="padding-left: 0; padding-right: 0">
              <view class="feed-ic" :class="i % 2 === 0 ? 'mint' : 'purple'"><text>{{ initial(orText(p.author, '站')) }}</text></view>
              <view class="grow" style="margin-left: 16rpx">
                <view class="row" style="flex-wrap: wrap">
                  <text v-if="p.pinned === 'true'" class="badge badge-warn" style="margin-right: 8rpx"><text>置顶</text></text>
                  <text v-if="p.spotlight === 'true'" class="badge badge-accent" style="margin-right: 8rpx"><text>精华</text></text>
                  <text class="li-title ellipsis">{{ p.title }}</text>
                </view>
                <view class="li-sub" style="margin-top: 4rpx">
                  <text>{{ p.author }} · {{ p.replies }} 回 · {{ p.likes }} 赞</text>
                </view>
              </view>
            </view>
          </template>

          <view v-else @click="go('/pages/community/square')" hover-class="hov" style="padding: 10rpx 0">
            <text class="small muted"><text>社区还没有帖子</text></text>
            <view class="tiny faint mono" style="margin-top: 4rpx"><text>点这里去发第一条 ›</text></view>
          </view>
        </view>
      </view>
    </scroll-view>

    <!-- 底部导航（半透明悬浮） -->
    <NavRail current="/pages/index/index" />
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh, onReady } from '@dcloudio/uni-app'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { store, isLogin, currentApp, currentAppName } from '@/utils/store.js'
import { statistics, feedbackList } from '@/utils/api.js'
import { squarePosts } from '@/utils/platform-api.js'
import { datetime, toNum as _toNum, toStr, toArr, toObj, orText as _orText, initial as _initial } from '@/utils/format.js'

/* R14：模板只能调用本文件声明的函数，这里做同名薄包装 */
function toNum(v) { return _toNum(v) }
function orText(v, def) { return _orText(v, def) }
function initial(v) { return _initial(v) }

const logged = computed(() => isLogin())
const appid = computed(() => store.appid)
const appName = computed(() => currentAppName())

/* 右上角头像：绑定了 QQ 就显示 QQ 头像，否则退回用户名首字母 */
const admin = computed(() => toObj(store.admin))
const adminQq = computed(() => toStr(admin.value['qq']))
const qqAvatar = computed(() => 'https://q1.qlogo.cn/g?b=qq&nk=' + adminQq.value + '&s=640')
const adminInitial = computed(() => initial(orText(admin.value['username'], '澜')))

const stats = ref({})
const pendingList = ref([])
const loading = ref(false)

/* 站长社区（首页预览 3 条） */
const sqPosts = ref([])
const sqTotal = ref(0)
const sqLoading = ref(false)

function dt(ts) {
  return datetime(ts).slice(5, 16)
}

/* ---------------- 入场动画 ---------------- */
/** reLaunch 每次都会重建页面，onReady 后翻转状态即可触发入场 transition */
const entered = ref(false)
onReady(() => {
  setTimeout(() => {
    entered.value = true
  }, 30)
})

/* ---------------- 问候语与日期 ---------------- */
const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 5) return '夜深了'
  if (h < 11) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

const wds = ['日', '一', '二', '三', '四', '五', '六']

const dateLine = computed(() => {
  const d = new Date()
  const wd = wds[d.getDay()]
  return `${d.getMonth() + 1}月${d.getDate()}日 · 星期${wd}`
})

function go(url) {
  uni.navigateTo({ url: url, fail: (_) => uni.reLaunch({ url: url }) })
}

/** 无原生 tabBar，统一 reLaunch 跳转 */
function switchTab(url) {
  uni.reLaunch({ url: url, fail: (_) => uni.reLaunch({ url: url }) })
}

/** 「我的」页入口统一走它 */
function gotoMine() {
  uni.reLaunch({ url: '/pages/mine/mine' })
}

async function loadStats() {
  if (!logged.value || appid.value == '') return
  loading.value = true
  try {
    stats.value = await statistics()
  } catch (e) {}
  loading.value = false
}

async function loadPending() {
  if (!logged.value || appid.value == '') return
  try {
    const r = await feedbackList()
    pendingList.value = toArr(r['list'])
      .filter((f) => toStr(f['status']) == 'pending')
      .slice(0, 3)
  } catch (e) {
    pendingList.value = []
  }
}

/* ---------------- 站长社区 ---------------- */

/**
 * 首页只取 3 条「最新回复」，站长身份走 /admin/api/square_posts。
 * 社区是全平台广场，不依赖当前 appid，所以未选应用时也能显示。
 */
async function loadSquare() {
  if (!logged.value) return
  sqLoading.value = true
  try {
    const r = await squarePosts('boss', { sort: 'active', page: 1, size: 3 })
    sqPosts.value = toArr(r['list'])
    sqTotal.value = toNum(r['total'])
  } catch (e) {
    sqPosts.value = []
  } finally {
    sqLoading.value = false
  }
}

/** 点帖子：带 id 跳社区页，由它直接展开详情（R15：模板事件处理器须 void） */
function openSquare(p) {
  openSquareAsync(p)
}

async function openSquareAsync(p) {
  uni.navigateTo({ url: `/pages/community/square?id=${toStr(p['id'])}` })
}

function refreshAll() {
  refreshAllAsync()
}

async function refreshAllAsync() {
  await loadStats()
  await loadPending()
  await loadSquare()
  uni.stopPullDownRefresh()
}

/** onShow 节流：从二级页返回时 5 秒内不重复拉取，避免来回点就把接口打爆 */
const THROTTLE = 5000
let lastAt = 0

onShow(() => {
  // 未登录直接去登录页（启动页播完就切到这里，不能停在空白页）
  if (!isLogin()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return
  }
  const now = Date.now()
  if (now - lastAt < THROTTLE) return
  lastAt = now
  refreshAll()
})

onPullDownRefresh(() => {
  lastAt = Date.now()
  refreshAll()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
/* ---------- 顶栏 ---------- */
.top {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 8rpx 4rpx 28rpx;
}

.date {
  font-size: 23rpx;
  color: #9aa3bd;
  letter-spacing: 1rpx;
}

.hello {
  font-size: 46rpx;
  font-weight: 700;
  margin-top: 6rpx;
}

.hello.md {
  font-size: 34rpx;
  margin-bottom: 10rpx;
}

.orb {
  width: 84rpx;
  height: 84rpx;
  border-radius: 999rpx;
  background-color: #1b2540;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

/* QQ 头像铺满圆形卡片 */
.orb-img {
  width: 84rpx;
  height: 84rpx;
  border-radius: 999rpx;
}

.orb-ch {
  color: #2bd9a6;
  font-size: 34rpx;
  font-weight: 700;
}

/* ---------- 应用主卡（深蓝 + 薄荷绿，双主题通用） ---------- */
.hero-card {
  background-color: #182042;
  border-radius: 32rpx;
  padding: 30rpx 30rpx 26rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 10rpx 30rpx rgba(11, 17, 38, 0.35);
}

.hero-ic {
  width: 80rpx;
  height: 80rpx;
  border-radius: 26rpx;
  background-color: rgba(43, 217, 166, 0.16);
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-ic text {
  color: #2bd9a6;
  font-size: 36rpx;
  font-weight: 700;
}

.hero-name {
  font-size: 31rpx;
  font-weight: 700;
  color: #ffffff;
}

.hero-sub {
  font-size: 23rpx;
  color: rgba(233, 237, 249, 0.55);
  margin-top: 4rpx;
  font-family: monospace;
}

.hero-pill {
  height: 44rpx;
  padding: 0 18rpx;
  border-radius: 999rpx;
  background-color: rgba(43, 217, 166, 0.16);
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-pill text {
  color: #2bd9a6;
  font-size: 21rpx;
}

.hero-bar {
  height: 8rpx;
  border-radius: 999rpx;
  background-color: rgba(255, 255, 255, 0.1);
  margin-top: 26rpx;
  overflow: hidden;
}

.hero-bar-in {
  width: 82%;
  height: 8rpx;
  border-radius: 999rpx;
  background-color: #2bd9a6;
}

.hero-foot {
  margin-top: 14rpx;
}

.hero-foot-t {
  font-size: 21rpx;
  color: rgba(233, 237, 249, 0.45);
  letter-spacing: 1rpx;
}

.hero-foot-t.mint {
  color: #2bd9a6;
}

/* ---------- 数据块 ---------- */
.tile-label {
  font-size: 23rpx;
  color: #9aa3bd;
}

.tile-num {
  font-size: 52rpx;
  font-weight: 700;
  margin-top: 8rpx;
  font-family: monospace;
}

.tile-ic {
  width: 64rpx;
  height: 64rpx;
  border-radius: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tile-ic text {
  font-size: 28rpx;
  font-weight: 700;
}

.tile-ic.mint {
  background-color: rgba(43, 217, 166, 0.15);
}

.tile-ic.mint text {
  color: #12b389;
}

.tile-ic.blue {
  background-color: rgba(91, 124, 250, 0.15);
}

.tile-ic.blue text {
  color: #5b7cfa;
}

/* ---------- 大数字卡 ---------- */
.big-card {
  background-color: #182042;
  border-radius: 32rpx;
  padding: 30rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 10rpx 30rpx rgba(11, 17, 38, 0.35);
}

.big-label {
  font-size: 23rpx;
  color: rgba(233, 237, 249, 0.55);
  letter-spacing: 1rpx;
}

.up-pill {
  height: 44rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  background-color: rgba(43, 217, 166, 0.16);
  display: flex;
  align-items: center;
  justify-content: center;
}

.up-pill text {
  color: #2bd9a6;
  font-size: 21rpx;
}

.big-val {
  font-size: 76rpx;
  font-weight: 700;
  color: #ffffff;
  margin-top: 18rpx;
  line-height: 1.05;
  font-family: monospace;
}

.big-foot {
  margin-top: 20rpx;
}

.big-foot-t {
  font-size: 22rpx;
  color: rgba(233, 237, 249, 0.45);
}

/* ---------- 快捷操作 ---------- */
.sec-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 4rpx 6rpx 18rpx;
}

.sec-title {
  font-size: 29rpx;
  font-weight: 700;
}

.sec-more {
  font-size: 23rpx;
  color: #12b389;
}

.qa-row {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.qa {
  width: 23%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 22rpx 0 18rpx;
  background-color: #ffffff;
  border-radius: 26rpx;
  box-shadow: 0 4rpx 14rpx rgba(19, 26, 48, 0.06);
}

.qa-ic {
  width: 72rpx;
  height: 72rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.qa-ic text {
  font-size: 30rpx;
  font-weight: 700;
}

.qa-ic.mint {
  background-color: rgba(43, 217, 166, 0.15);
}

.qa-ic.mint text {
  color: #12b389;
}

.qa-ic.blue {
  background-color: rgba(91, 124, 250, 0.15);
}

.qa-ic.blue text {
  color: #5b7cfa;
}

.qa-ic.purple {
  background-color: rgba(139, 109, 255, 0.15);
}

.qa-ic.purple text {
  color: #8b6dff;
}

.qa-ic.amber {
  background-color: rgba(255, 176, 32, 0.16);
}

.qa-ic.amber text {
  color: #d98b00;
}

.qa-t {
  font-size: 22rpx;
}

/* ---------- 最近动态 ---------- */
.feed-ic {
  width: 64rpx;
  height: 64rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.feed-ic text {
  font-size: 26rpx;
  font-weight: 700;
}

.feed-ic.mint {
  background-color: rgba(43, 217, 166, 0.15);
}

.feed-ic.mint text {
  color: #12b389;
}

.feed-ic.purple {
  background-color: rgba(139, 109, 255, 0.15);
}

.feed-ic.purple text {
  color: #8b6dff;
}

/* ---------- 深色主题微调（本地类） ---------- */
.theme-dark .qa {
  background-color: #141c3a;
  box-shadow: 0 4rpx 14rpx rgba(0, 0, 0, 0.25);
}

.theme-dark .qa-t {
  color: #c7cfe6;
}
</style>
