<template>
  <view class="page-wrap" :class="themeCls">
  <scroll-view class="page-scroll page-anim" :class="{ 'page-in': entered }" scroll-y :show-scrollbar="false" @scrolltolower="loadMore">
    <view class="page rail-page">
    <!-- 搜索 -->
    <view class="search">
      <input
        class="input grow"
        v-model="keyword"
        placeholder="搜索账号 / 昵称 / 邮箱"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="doSearch"
      />
      <button class="btn btn-primary btn-sm" style="width: 132rpx" @click="doSearch">搜索</button>
    </view>

    <!-- 统计 -->
    <view class="card stats-card">
      <view class="grid-2">
        <view class="cell s">
          <view class="s-num mono"><text>{{ toNum(stats.total) }}</text></view>
          <view class="tiny faint"><text>总用户</text></view>
        </view>
        <view class="cell s">
          <view class="s-num mono"><text>{{ toNum(stats.vip) }}</text></view>
          <view class="tiny faint"><text>会员</text></view>
        </view>
        <view class="cell s">
          <view class="s-num mono"><text>{{ toNum(stats.banned) }}</text></view>
          <view class="tiny faint"><text>封禁中</text></view>
        </view>
        <view class="cell s">
          <view class="s-num mono"><text>{{ toNum(stats.coin) }}</text></view>
          <view class="tiny faint"><text>金币总量</text></view>
        </view>
      </view>
    </view>

    <!-- 列表 -->
    <view class="card card-flat">
      <view v-if="!list.length" class="empty"><text>{{ loading ? '加载中…' : keyword != '' ? '没有匹配的用户' : '暂无用户' }}</text></view>
      <view v-for="u in list" :key="u.id" class="li" @click="openUser(u)" hover-class="hov">
        <view class="avatar" :class="u.vip === 'true' ? 'avatar-vip' : ''"><text>{{ initial(orText(u.name, toStr(u.user))) }}</text></view>
        <view class="grow">
          <view class="row between">
            <text class="li-title ellipsis" style="max-width: 55%">{{ u.name }}</text>
            <text class="mono small coin" :class="{ 'coin-zero': toNum(u.coin) == 0 }">{{ u.coin }} 币</text>
          </view>
          <view class="row between" style="margin-top: 4rpx">
            <text class="li-sub ellipsis" style="max-width: 55%">{{ u.user }}</text>
            <view class="row" >
              <view v-if="u.vip === 'true'" class="badge badge-accent"><text>会员</text></view>
              <view v-if="u.ban === 'true'" class="badge badge-danger"><text>封禁</text></view>
              <view v-if="u.vip !== 'true' && u.ban !== 'true'" class="badge"><text>普通</text></view>
            </view>
          </view>
        </view>
      </view>

      <view v-if="list.length" class="load-more">
        <text v-if="loading" class="tiny faint">加载中…</text>
        <text v-else-if="hasMore" class="more-btn" @click="loadMore">加载更多</text>
        <text v-else class="tiny faint">共 {{ total }} 位用户</text>
      </view>
    </view>

    <view class="footer"><text>点列表项查看用户详情</text></view>
  
    <!-- 侧边悬浮导航 -->
    </view>
  </scroll-view>

  <!-- 底部导航（半透明悬浮） -->
  <NavRail current="/pages/users/list" />
</view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { toNum as _toNum, toStr as _toStr, toArr, toObj, orText as _orText, initial as _initial } from '@/utils/format.js'

/* R14：模板只能调用本文件声明的函数，这里做同名薄包装 */
function toNum(v) { return _toNum(v) }
function toStr(v) { return _toStr(v) }
function orText(v, def) { return _orText(v, def) }
function initial(v) { return _initial(v) }
import { onShow, onPullDownRefresh, onReachBottom, onReady } from '@dcloudio/uni-app'
import { store, isLogin } from '@/utils/store.js'
import { userList } from '@/utils/api.js'


/** 页面入场动画：onReady 后翻转状态触发 transition */
const entered = ref(false)
onReady(() => {
  setTimeout(() => {
    entered.value = true
  }, 30)
})

const keyword = ref('')
const list = ref([])
const total = ref(0)
const page = ref(1)
const limit = 20
const stats = ref({})
const loading = ref(false)
let reqId = 0

const hasMore = computed(() => list.value.length < total.value)

function guard() {
  if (!isLogin()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return false
  }
  if (store.appid == '') {
    uni.showModal({ title: '还没有应用', content: '请先在「我的」里创建应用', showCancel: false })
    return false
  }
  return true
}

async function load(reset = false) {
  if (!guard()) return
  // 上拉加载中允许下拉刷新（reset 优先），只挡「同时发起两个加载更多」
  if (loading.value && !reset) return
  if (reset) page.value = 1
  const seq = ++reqId
  loading.value = true
  try {
    const r = await userList({ page: page.value, limit: limit, keyword: keyword.value })
    // 请求已经被更新的请求取代，丢弃这次的响应，避免旧数据覆盖新数据
    if (seq !== reqId) return
    const rows = toArr(r['list'])
    list.value = reset ? rows : list.value.concat(rows)
    total.value = toNum(r['total'])
    stats.value = toObj(r['stats'])
  } catch (e) {
  } finally {
    if (seq === reqId) {
      loading.value = false
      uni.stopPullDownRefresh()
    }
  }
}

function doSearch() {
  load(true)
}

function loadMore() {
  if (!hasMore.value || loading.value) return
  page.value += 1
  load(false)
}

function openUser(u) {
  uni.navigateTo({ url: `/pages/users/detail?user=${encodeURIComponent(toStr(u['user']))}` })
}

onShow(() => {
  load(true)
})
onPullDownRefresh(() => {
  load(true)
})
onReachBottom(loadMore)
/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.search {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 20rpx;
}

.search .input {
  background-color: #eaeef7;
  border-color: rgba(20, 22, 15, 0.12);
}

.stats-card {
  padding: 22rpx 24rpx;
}

.s {
  text-align: center;
  position: relative;
  padding: 6rpx 0;
}

.s-num {
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.5rpx;
}

.avatar-vip {
  border-color: rgba(14, 181, 138, 0.4);
  color: #0eb58a;
  background-color: rgba(14, 181, 138, 0.1);
}

.coin {
  color: #8a5a00;
}

.coin-zero {
  color: #9a9e90;
}

.load-more {
  padding: 26rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.more-btn {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  color: #0eb58a;
  padding: 10rpx 34rpx;
  border: 1rpx solid rgba(14, 181, 138, 0.4);
  border-radius: 0;
  background-color: #e7ebf4;
}
</style>
