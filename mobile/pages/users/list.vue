<template>
  <view class="page">
    <!-- 搜索 -->
    <view class="search">
      <input
        class="input grow"
        v-model.trim="keyword"
        placeholder="搜索账号 / 昵称 / 邮箱"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="doSearch"
      />
      <button class="btn btn-primary btn-sm" style="margin-left: 14rpx; width: 120rpx" @click="doSearch">搜索</button>
    </view>

    <!-- 统计 -->
    <view class="card stats-card">
      <view class="grid-2">
        <view class="cell s">
          <view class="s-num mono">{{ stats.total || 0 }}</view>
          <view class="tiny faint">总用户</view>
        </view>
        <view class="cell s">
          <view class="s-num mono">{{ stats.vip || 0 }}</view>
          <view class="tiny faint">会员</view>
        </view>
        <view class="cell s">
          <view class="s-num mono">{{ stats.banned || 0 }}</view>
          <view class="tiny faint">封禁中</view>
        </view>
        <view class="cell s">
          <view class="s-num mono">{{ stats.coin || 0 }}</view>
          <view class="tiny faint">金币总量</view>
        </view>
      </view>
    </view>

    <!-- 列表 -->
    <view class="card card-flat">
      <view v-if="!list.length" class="empty">{{ loading ? '加载中…' : keyword ? '没有匹配的用户' : '暂无用户' }}</view>
      <view v-for="u in list" :key="u.id" class="li" @click="openUser(u)">
        <view class="avatar">{{ (u.name || u.user || '?').slice(0, 1) }}</view>
        <view class="grow">
          <view class="row between">
            <text class="li-title ellipsis" style="max-width: 55%">{{ u.name }}</text>
            <text class="mono small faint">{{ u.coin }} 币</text>
          </view>
          <view class="row between" style="margin-top: 4rpx">
            <text class="li-sub ellipsis" style="max-width: 55%">{{ u.user }}</text>
            <view class="row" style="gap: 8rpx">
              <view v-if="u.vip === 'true'" class="badge badge-accent">会员</view>
              <view v-if="u.ban === 'true'" class="badge badge-danger">封禁</view>
              <view v-if="u.vip !== 'true' && u.ban !== 'true'" class="badge">普通</view>
            </view>
          </view>
        </view>
      </view>

      <view v-if="list.length" class="load-more">
        <text v-if="loading" class="tiny faint">加载中…</text>
        <text v-else-if="hasMore" class="tiny" style="color: #ff5a1f" @click="loadMore">加载更多</text>
        <text v-else class="tiny faint">共 {{ total }} 位用户</text>
      </view>
    </view>

    <view class="footer">TAP A ROW TO OPEN DETAIL</view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { store, isLogin } from '@/utils/store.js'
import { userList } from '@/utils/api.js'

const keyword = ref('')
const list = ref([])
const total = ref(0)
const page = ref(1)
const limit = 20
const stats = ref({})
const loading = ref(false)

const hasMore = computed(() => list.value.length < total.value)

function guard() {
  if (!isLogin()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return false
  }
  if (!store.appid) {
    uni.showModal({ title: '还没有应用', content: '请先在「我的」里创建应用', showCancel: false })
    return false
  }
  return true
}

async function load(reset = false) {
  if (!guard()) return
  if (loading.value) return
  loading.value = true
  if (reset) {
    page.value = 1
  }
  try {
    const r = await userList({ page: page.value, limit, keyword: keyword.value })
    const rows = r.list || []
    list.value = reset ? rows : [...list.value, ...rows]
    total.value = Number(r.total) || 0
    stats.value = r.stats || {}
  } catch (e) {
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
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
  uni.navigateTo({ url: `/pages/users/detail?user=${encodeURIComponent(u.user)}` })
}

onShow(() => load(true))
onPullDownRefresh(() => load(true))
onReachBottom(loadMore)
</script>

<style scoped>
.search {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.stats-card {
  padding: 22rpx 24rpx;
}

.s {
  text-align: center;
}

.s-num {
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.3;
}

.load-more {
  padding: 26rpx 0;
  text-align: center;
}
</style>
