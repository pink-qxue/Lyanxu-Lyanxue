<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page">    <view class="seg">
      <view v-for="t in tabs" :key="t.key" class="seg-item" :class="{ on: tab === t.key }" @click="tab = t.key" hover-class="hov"><text>
        {{ t.name }}</text><text v-if="t.key === 'pending' && pending > 0" class="dot"> {{ pending }}</text>
      </view>
    </view>

    <view class="card card-flat">
      <view v-if="!shown.length" class="empty"><text>{{ loading ? '加载中…' : '暂无反馈' }}</text></view>

      <view v-for="f in shown" :key="f.id" class="fb">
        <view class="row between">
          <view class="row" >
            <text class="small strong">{{ orText(f.user, '匿名用户') }}</text>
            <view class="badge" :class="f.status === 'pending' ? 'badge-warn' : 'badge-ok'"><text>
              {{ f.status === 'pending' ? '待处理' : '已回复' }}
            </text></view>
          </view>
          <text class="tiny faint mono">{{ datetime(f.time).slice(5, 16) }}</text>
        </view>

        <view class="content"><text>{{ f.content }}</text></view>

        <view v-if="f.reply" class="reply">
          <text class="tiny faint">站长回复</text>
          <view class="small" style="margin-top: 6rpx"><text>{{ f.reply }}</text></view>
        </view>

        <view class="row" style="margin-top: 16rpx">
          <button class="btn btn-sm grow" @click="toggleReply(f)">{{ openId === f.id ? '收起' : f.reply ? '重新回复' : '回复' }}</button>
          <button class="btn btn-sm btn-danger" style="width: 130rpx" @click="remove(f)">删除</button>
        </view>

        <view v-if="openId === f.id" class="reply-box">
          <textarea
            class="textarea"
            v-model="draft"
            placeholder="输入回复内容…"
            placeholder-class="placeholder"
            style="min-height: 170rpx"
            :auto-height="false"
          />
          <button class="btn btn-primary btn-block btn-sm" style="margin-top: 14rpx" @click="send(f)">发送回复</button>
        </view>
      </view>
    </view>

    <view class="footer"><text>REPLIES SHOW UP IN THE APP</text></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { store, isLogin } from '@/utils/store.js'
import { feedbackList, feedbackReply, feedbackDelete } from '@/utils/api.js'
import { toast, toastOk, confirm, datetime as _datetime, toNum, toArr, toStr, orText as _orText } from '@/utils/format.js'

/* R14：模板不能直接调用跨模块导入函数，本地薄包装 */
function orText(v, def) {
  return _orText(v, def)
}

function datetime(v) {
  return _datetime(v)
}

const list = ref([])
const pending = ref(0)
const loading = ref(false)
const tab = ref('pending')
const openId = ref('')
const draft = ref('')

const tabs = [
  { key: 'pending', name: '待处理' },
  { key: 'replied', name: '已回复' },
  { key: 'all', name: '全部' },
]

const shown = computed(() => {
  if (tab.value === 'all') return list.value
  return list.value.filter((f) =>
    tab.value === 'pending' ? toStr(f['status']) === 'pending' : toStr(f['status']) !== 'pending'
  )
})

watch(tab, () => {
  openId.value = ''
})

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

/* R15：模板事件处理器与生命周期回调体必须 void */
function load() {
  loadAsync()
}

async function loadAsync() {
  if (!guard()) return
  loading.value = true
  try {
    const r = await feedbackList()
    list.value = toArr(r['list'])
    pending.value = toNum(r['pending'])
  } catch (e) {
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

function toggleReply(f) {
  const fid = toStr(f['id'])
  if (openId.value === fid) {
    openId.value = ''
    return
  }
  openId.value = fid
  draft.value = toStr(f['reply'])
}

function send(f) {
  sendAsync(f)
}

async function sendAsync(f) {
  const text = draft.value.trim()
  if (text == '') return toast('请输入回复内容')
  try {
    await feedbackReply(toStr(f['id']), text)
    toastOk('已回复')
    openId.value = ''
    draft.value = ''
    load()
  } catch (e) {}
}

function remove(f) {
  removeAsync(f)
}

async function removeAsync(f) {
  if (!(await confirm('删除这条反馈？删除后不可恢复。'))) return
  try {
    await feedbackDelete(toStr(f['id']))
    toastOk('已删除')
    load()
  } catch (e) {}
}

onShow(() => {
  load()
})
onPullDownRefresh(() => {
  load()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.dot {
  font-size: 20rpx;
  color: #0eb58a;
}

.fb {
  padding: 24rpx 26rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.content {
  font-size: 27rpx;
  line-height: 1.7;
  margin-top: 12rpx;
  color: #131a30;
  white-space: pre-wrap;
}

.reply {
  margin-top: 14rpx;
  padding: 16rpx 18rpx;
  background-color: #eaeef7;
  border: 1rpx solid rgba(14, 181, 138, 0.4);
  border-radius: 0;
}

.reply-box {
  margin-top: 16rpx;
}
</style>
