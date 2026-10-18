<template>
  <view class="page" v-if="doc">
    <view class="card">
      <view class="doc-title">{{ doc.title }}</view>
      <view class="row between tiny faint" style="margin-top: 12rpx">
        <text>创建 {{ datetime(doc.time) }}</text>
        <text>更新 {{ datetime(doc.modify) }}</text>
      </view>
      <view class="divider"></view>
      <view class="content">{{ doc.content || '（空文档）' }}</view>
    </view>

    <button class="btn btn-block" @click="copy(doc.content)">复制全文</button>
  </view>

  <view class="page" v-else>
    <view class="card"><view class="empty">{{ err || '加载中…' }}</view></view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { request } from '@/utils/request.js'
import { datetime, copy } from '@/utils/format.js'

const doc = ref(null)
const err = ref('')

onLoad(async (q) => {
  const id = q?.id
  if (!id) {
    err.value = '缺少文档 ID'
    return
  }
  try {
    doc.value = await request('/api/file_api_query', { id }, { loading: true })
  } catch (e) {
    err.value = e?.msg || '文档不存在'
  }
})
</script>

<style scoped>
.doc-title {
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.4;
}

.content {
  font-size: 28rpx;
  line-height: 1.85;
  white-space: pre-wrap;
  color: #2b2d30;
}
</style>
