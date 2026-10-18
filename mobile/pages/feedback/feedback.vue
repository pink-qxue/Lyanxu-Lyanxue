<template>
  <view class="page">
    <view v-if="!isLogin()" class="card">
      <view class="empty">登录后提交反馈</view>
      <button class="btn btn-primary btn-block" @click="goLogin">去登录</button>
    </view>

    <template v-else>
      <view class="card">
        <view class="card-hd">
          <view class="card-title">提交反馈</view>
          <text class="tiny faint mono">{{ form.content.length }}/2000</text>
        </view>
        <textarea
          class="textarea"
          v-model="form.content"
          placeholder="描述你遇到的问题或建议，站长会在后台回复"
          placeholder-class="placeholder"
          maxlength="2000"
        />
        <button class="btn btn-primary btn-block" style="margin-top: 20rpx" :class="{ 'btn-disabled': loading }" :disabled="loading" @click="submit">
          {{ loading ? '提交中…' : '提交' }}
        </button>
      </view>

      <view class="row between" style="padding: 4rpx 6rpx 14rpx">
        <text class="tiny faint mono">MY FEEDBACK · {{ list.length }}</text>
        <text class="tiny faint" @click="load">刷新</text>
      </view>

      <view v-if="!list.length" class="card"><view class="empty">还没有提交过反馈</view></view>

      <view v-for="f in list" :key="f.id" class="card">
        <view class="row between">
          <view class="badge" :class="f.status === 'replied' ? 'badge-ok' : 'badge-warn'">
            {{ f.status === 'replied' ? '已回复' : '待处理' }}
          </view>
          <text class="tiny faint">{{ datetime(f.time) }}</text>
        </view>
        <view class="content">{{ f.content }}</view>
        <view v-if="f.reply" class="reply">
          <view class="tiny" style="color: #128a52; margin-bottom: 6rpx">站长回复</view>
          <view class="small">{{ f.reply }}</view>
        </view>
        <view class="row" style="justify-content: flex-end; margin-top: 16rpx">
          <text class="tiny faint" @click="remove(f)">删除</text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { request } from '@/utils/request.js'
import { isLogin } from '@/utils/store.js'
import { datetime, toastOk, confirm } from '@/utils/format.js'

const form = reactive({ content: '' })
const list = ref([])
const loading = ref(false)

async function load() {
  if (!isLogin()) return
  try {
    const r = await request('/api/feedback_api_list', {}, { silent: true })
    list.value = r.list || []
  } catch (e) {
    list.value = []
  }
}

async function submit() {
  if (!form.content.trim()) return uni.showToast({ title: '请填写反馈内容', icon: 'none' })
  loading.value = true
  try {
    await request('/api/feedback_api_send', { content: form.content.trim() }, { loading: true, loadingText: '提交中' })
    toastOk('提交成功')
    form.content = ''
    await load()
  } catch (e) {
  } finally {
    loading.value = false
  }
}

async function remove(f) {
  const ok = await confirm('删除这条反馈？', '确认删除')
  if (!ok) return
  try {
    await request('/api/feedback_api_delete', { id: f.id })
    toastOk('已删除')
    await load()
  } catch (e) {}
}

function goLogin() {
  uni.navigateTo({ url: '/pages/login/login' })
}

onShow(load)
</script>

<style scoped>
.content {
  font-size: 27rpx;
  line-height: 1.7;
  margin-top: 16rpx;
  white-space: pre-wrap;
  color: #2b2d30;
}

.reply {
  margin-top: 16rpx;
  padding: 18rpx 20rpx;
  background: #eefaf3;
  border: 1rpx solid #cdeadd;
  border-radius: 8rpx;
}
</style>
