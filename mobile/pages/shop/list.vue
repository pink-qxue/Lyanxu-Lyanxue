<template>
  <view class="page">
    <!-- 搜索 -->
    <view class="search">
      <input
        class="input grow"
        v-model.trim="keyword"
        placeholder="搜索商品名称或介绍"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="doSearch"
      />
      <button class="btn btn-sm" style="width: 140rpx" @click="doSearch">搜索</button>
      <button v-if="keyword" class="btn btn-sm btn-ghost" style="width: 120rpx" @click="clearSearch">清空</button>
    </view>

    <view class="row between" style="padding: 4rpx 6rpx 16rpx">
      <text class="tiny faint mono">{{ list.length }} ITEMS</text>
      <text v-if="profile" class="tiny" :class="profile.vip === 'true' ? '' : 'faint'" :style="profile.vip === 'true' ? 'color:#d0450f' : ''">
        {{ profile.vip === 'true' ? '会员折扣已生效' : '开通会员享折扣' }}
      </text>
    </view>

    <view v-if="!loading && !list.length" class="card">
      <view class="empty">暂无商品</view>
    </view>

    <view v-for="it in list" :key="it.id" class="card item" @click="open(it)">
      <view class="row between">
        <view class="grow">
          <view class="name">{{ it.name }}</view>
          <view class="tiny faint" style="margin-top: 6rpx">{{ it.introduce || '暂无介绍' }}</view>
        </view>
        <view class="badge" :class="it.type === 'vip' ? 'badge-accent' : ''">{{ it.type === 'vip' ? '会员' : '兑换码' }}</view>
      </view>

      <view class="row between" style="margin-top: 18rpx">
        <view class="row" style="align-items: baseline; gap: 10rpx">
          <text class="price mono">{{ priceOf(it) }}</text>
          <text class="tiny faint">金币</text>
          <text v-if="discounted(it)" class="tiny faint" style="text-decoration: line-through">{{ it.coin }}</text>
        </view>
        <view class="tiny faint">
          {{ stockText(it) }}
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { request } from '@/utils/request.js'
import { store } from '@/utils/store.js'

const keyword = ref('')
const list = ref([])
const loading = ref(false)
const profile = computed(() => store.profile)

const isVip = computed(() => profile.value?.vip === 'true')

function discounted(it) {
  return isVip.value && Number(it.fracture) < 1 && Number(it.coin) > 0
}

/** 与后端一致：floor(原价 × 折扣)，有价商品最低 1 金币 */
function priceOf(it) {
  const base = Number(it.coin) || 0
  if (!Number(it.coin)) return 0
  const d = isVip.value ? Number(it.fracture) || 1 : 1
  let paid = Math.floor(base * d)
  if (base > 0 && paid < 1) paid = 1
  return paid
}

async function load() {
  loading.value = true
  try {
    const r = await request('/api/shop_api_list', {}, { silent: true })
    list.value = r.list || []
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

async function doSearch() {
  if (!keyword.value) return load()
  loading.value = true
  try {
    const r = await request('/api/shop_api_search', { keyword: keyword.value }, { silent: true })
    list.value = r.list || []
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function clearSearch() {
  keyword.value = ''
  load()
}

function stockText(it) {
  return Number(it.stock) < 0 ? '不限量' : '库存 ' + it.stock
}

function open(it) {
  uni.navigateTo({ url: '/pages/shop/detail?id=' + encodeURIComponent(it.id) })
}

onShow(load)
onPullDownRefresh(async () => {
  await (keyword.value ? doSearch() : load())
  uni.stopPullDownRefresh()
})
</script>

<style scoped>
.search {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-bottom: 18rpx;
}

.item {
  padding: 24rpx 24rpx;
}

.name {
  font-size: 30rpx;
  font-weight: 600;
}

.price {
  font-size: 42rpx;
  font-weight: 700;
  color: #d0450f;
}
</style>
