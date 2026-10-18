<template>
  <view class="page">
    <view v-if="!isLogin()" class="card">
      <view class="empty">登录后查看文档</view>
      <button class="btn btn-primary btn-block" @click="goLogin">去登录</button>
    </view>

    <template v-else>
      <view class="row between" style="padding: 4rpx 6rpx 16rpx">
        <text class="tiny faint mono">{{ list.length }} DOCUMENTS</text>
        <text class="tiny faint" @click="load">刷新</text>
      </view>

      <view v-if="!loading && !list.length" class="card"><view class="empty">暂无文档</view></view>

      <view v-for="d in list" :key="d.id" class="card doc" @click="open(d)">
        <view class="row between">
          <view class="doc-title grow">{{ d.title }}</view>
          <text class="tiny faint mono">›</text>
        </view>
        <view class="tiny faint doc-preview">{{ preview(d.content) }}</view>
        <view class="divider" style="margin: 16rpx 0 12rpx"></view>
        <view class="row between tiny faint">
          <text>更新于 {{ datetime(d.modify) }}</text>
          <text class="mono">{{ (d.content || '').length }} 字</text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { request } from '@/utils/request.js'
import { isLogin } from '@/utils/store.js'
import { datetime } from '@/utils/format.js'

const list = ref([])
const loading = ref(false)

function preview(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim()
  return s.length > 60 ? s.slice(0, 60) + '…' : s || '（空文档）'
}

async function load() {
  if (!isLogin()) return
  loading.value = true
  try {
    const r = await request('/api/dense_obtain_list', {}, { silent: true })
    list.value = r.list || []
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function open(d) {
  uni.navigateTo({ url: '/pages/docs/detail?id=' + encodeURIComponent(d.id) })
}

function goLogin() {
  uni.navigateTo({ url: '/pages/login/login' })
}

onShow(load)
onPullDownRefresh(async () => {
  await load()
  uni.stopPullDownRefresh()
})
</script>

<style scoped>
.doc {
  padding: 24rpx;
}

.doc-title {
  font-size: 30rpx;
  font-weight: 600;
}

.doc-preview {
  margin-top: 8rpx;
  line-height: 1.6;
}
</style>
