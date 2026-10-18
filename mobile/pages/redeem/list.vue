<template>
  <view class="page">
    <!-- 概览 -->
    <view class="card">
      <view class="grid-2">
        <view class="cell s">
          <view class="s-num mono">{{ stats.total || 0 }}</view>
          <view class="tiny faint">卡密总量</view>
        </view>
        <view class="cell s">
          <view class="s-num mono" style="color: #128a52">{{ stats.unused || 0 }}</view>
          <view class="tiny faint">可用</view>
        </view>
        <view class="cell s">
          <view class="s-num mono">{{ stats.used || 0 }}</view>
          <view class="tiny faint">已使用</view>
        </view>
        <view class="cell s">
          <view class="s-num mono" style="color: #ff5a1f">{{ stats.total - stats.unused - stats.used }}</view>
          <view class="tiny faint">已作废</view>
        </view>
      </view>
    </view>

    <!-- 生成 -->
    <view class="card">
      <view class="card-hd" @click="formOpen = !formOpen">
        <view class="card-title">批量生成 / GENERATE</view>
        <text class="tiny" style="color: #ff5a1f">{{ formOpen ? '收起' : '展开' }}</text>
      </view>

      <template v-if="formOpen">
        <view class="seg" style="margin-top: 4rpx">
          <view class="seg-item" :class="{ on: form.type === 'coin' }" @click="form.type = 'coin'">金币卡</view>
          <view class="seg-item" :class="{ on: form.type === 'vip' }" @click="form.type = 'vip'">会员卡</view>
        </view>

        <view class="row gap">
          <view class="field grow" style="margin-bottom: 0">
            <view class="label">{{ form.type === 'vip' ? '时长（天）' : '面值（金币）' }}</view>
            <input class="input mono" v-model="form.amount" type="number" placeholder="如 100" placeholder-class="placeholder" />
          </view>
          <view class="field grow" style="margin-bottom: 0">
            <view class="label">数量（1~500）</view>
            <input class="input mono" v-model="form.count" type="number" placeholder="如 10" placeholder-class="placeholder" />
          </view>
        </view>

        <view class="row gap" style="margin-top: 22rpx">
          <view class="field grow" style="margin-bottom: 0">
            <view class="label">有效期（天，0=永久）</view>
            <input class="input mono" v-model="form.expires" type="number" placeholder="0" placeholder-class="placeholder" />
          </view>
          <view class="field grow" style="margin-bottom: 0">
            <view class="label">批次备注</view>
            <input class="input" v-model="form.note" placeholder="选填" placeholder-class="placeholder" />
          </view>
        </view>

        <button class="btn btn-primary btn-block" style="margin-top: 26rpx" @click="create">生 成</button>
        <view class="tiny faint" style="margin-top: 12rpx; line-height: 1.7">
          会员卡的面值＝赠送天数；金币卡的面值＝增加的金币数。生成后客户端用「卡密兑换」入口使用。
        </view>
      </template>
    </view>

    <!-- 列表 -->
    <view class="seg">
      <view v-for="t in tabs" :key="t.key" class="seg-item" :class="{ on: filter === t.key }" @click="switchFilter(t.key)">
        {{ t.name }}
      </view>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty">{{ loading ? '加载中…' : '暂无卡密' }}</view>
      <view v-for="c in list" :key="c.id" class="li">
        <view class="grow">
          <view class="row between">
            <text class="code mono ellipsis" style="max-width: 62%" @click="copyOne(c.code)">{{ c.code }}</text>
            <view class="badge" :class="badgeOf(c.status)">{{ statusName(c.status) }}</view>
          </view>
          <view class="row between" style="margin-top: 6rpx">
            <text class="li-sub">
              {{ c.kind === 'vip' ? '会员 ' + c.amount + ' 天' : c.amount + ' 金币' }}
              <text v-if="c.expires" class="faint"> · 至 {{ day(c.expires).slice(5) }}</text>
            </text>
            <text class="tiny faint mono">{{ day(c.created).slice(5) }}</text>
          </view>
        </view>
        <text v-if="c.status === 'unused'" class="act" @click="revoke(c)">作废</text>
      </view>

      <view v-if="list.length" class="load-more">
        <text v-if="loading" class="tiny faint">加载中…</text>
        <text v-else-if="hasMore" class="tiny" style="color: #ff5a1f" @click="loadMore">加载更多</text>
        <text v-else class="tiny faint">共 {{ total }} 张</text>
      </view>
    </view>

    <view class="footer">TAP A CODE TO COPY</view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { onShow, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { store, isLogin } from '@/utils/store.js'
import { codeList, codeCreate, codeRevoke } from '@/utils/api.js'
import { toast, toastOk, confirm, copy, day } from '@/utils/format.js'

const stats = ref({})
const list = ref([])
const total = ref(0)
const page = ref(1)
const limit = 50
const loading = ref(false)
const filter = ref('')
const formOpen = ref(false)

const form = reactive({ type: 'coin', amount: '', count: '10', expires: '0', note: '' })

const tabs = [
  { key: '', name: '全部' },
  { key: 'unused', name: '可用' },
  { key: 'used', name: '已用' },
  { key: 'revoked', name: '作废' },
]

const hasMore = computed(() => list.value.length < total.value)

const STATUS = { unused: '未使用', used: '已使用', revoked: '已作废', expired: '已过期' }
const statusName = (s) => STATUS[s] || s
const badgeOf = (s) => (s === 'unused' ? 'badge-ok' : s === 'used' ? 'badge-accent' : s === 'revoked' ? 'badge-danger' : 'badge-warn')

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
  if (reset) page.value = 1
  try {
    const r = await codeList({ page: page.value, limit, status: filter.value })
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

function loadMore() {
  if (!hasMore.value || loading.value) return
  page.value += 1
  load(false)
}

function switchFilter(k) {
  if (filter.value === k) return
  filter.value = k
  load(true)
}

async function create() {
  const amount = Math.trunc(Number(form.amount))
  const count = Math.trunc(Number(form.count))
  if (!amount || amount <= 0) return toast(form.type === 'vip' ? '请输入会员天数' : '请输入金币面值')
  if (!count || count <= 0) return toast('请输入生成数量')
  if (count > 500) return toast('单次最多 500 张')

  try {
    const r = await codeCreate({
      type: form.type,
      amount,
      count,
      note: form.note,
      expires_days: Number(form.expires) || 0,
    })
    const codes = r.list || []
    uni.showModal({
      title: `已生成 ${r.count || codes.length} 张`,
      content: `批次 ${r.batch}\n\n${codes.slice(0, 6).join('\n')}${codes.length > 6 ? '\n…' : ''}`,
      confirmText: '复制全部',
      cancelText: '关闭',
      success: (m) => {
        if (m.confirm) copy(codes.join('\n'))
      },
    })
    form.amount = ''
    load(true)
  } catch (e) {}
}

async function revoke(c) {
  if (!(await confirm(`确定作废卡密 ${c.code} 吗？`))) return
  try {
    await codeRevoke(c.id)
    toastOk('已作废')
    load(true)
  } catch (e) {}
}

function copyOne(code) {
  copy(code)
}

onShow(() => load(true))
onPullDownRefresh(() => load(true))
onReachBottom(loadMore)
</script>

<style scoped>
.s {
  text-align: center;
}

.s-num {
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.3;
}

.code {
  font-size: 27rpx;
  font-weight: 600;
  letter-spacing: 0.5rpx;
}

.act {
  font-size: 23rpx;
  color: #c62f2f;
  padding: 6rpx 10rpx;
  margin-left: 16rpx;
}

.load-more {
  padding: 26rpx 0;
  text-align: center;
}
</style>
