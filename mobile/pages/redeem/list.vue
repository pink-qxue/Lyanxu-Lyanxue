<template>
  <view class="page-wrap" :class="themeCls">
  <scroll-view class="page-scroll page-anim" :class="{ 'page-in': entered }" scroll-y :show-scrollbar="false" @scrolltolower="loadMore">
    <view class="page rail-page">
    <!-- 概览 -->
    <view class="card">
      <view class="grid-2">
        <view class="cell s">
          <view class="s-num mono"><text>{{ toNum(stats.total) }}</text></view>
          <view class="tiny faint"><text>卡密总量</text></view>
        </view>
        <view class="cell s">
          <view class="s-num mono" style="color: #2f6b3f"><text>{{ toNum(stats.unused) }}</text></view>
          <view class="tiny faint"><text>可用</text></view>
        </view>
        <view class="cell s">
          <view class="s-num mono"><text>{{ toNum(stats.used) }}</text></view>
          <view class="tiny faint"><text>已使用</text></view>
        </view>
        <view class="cell s">
          <view class="s-num mono" style="color: #0eb58a"><text>{{ revokedCount }}</text></view>
          <view class="tiny faint"><text>已作废</text></view>
        </view>
      </view>
    </view>

    <!-- 兑换会员（平台卡密） -->
    <view class="card">
      <view class="card-hd">
        <view class="card-title"><text>兑换会员 / REDEEM VIP</text></view>
        <view class="badge" :class="vipInfo.vip ? 'badge-accent' : ''"><text>
          {{ vipInfo.viptime > 0 ? day(vipInfo.viptime) + ' 到期' : '未开通' }}
        </text></view>
      </view>

      <view class="row gap" style="margin-top: 6rpx">
        <view class="field grow" style="margin-bottom: 0">
          <input
            class="input mono"
            v-model="vipCode"
            placeholder="输入平台卡密"
            placeholder-class="placeholder"
            @confirm="redeemVip"
          />
        </view>
        <button class="btn btn-primary" @click="redeemVip"><text>兑换</text></button>
      </view>

      <view v-if="vipList.length" style="margin-top: 16rpx">
        <view v-for="v in vipList" :key="v.id" class="row between vip-row">
          <text class="tiny mono ellipsis" style="max-width: 58%">{{ v.code }}</text>
          <text class="tiny faint">+{{ toStr(v.days) }} 天 · {{ day(v.used_at).slice(5) }}</text>
        </view>
      </view>
      <view v-else class="tiny faint" style="margin-top: 14rpx; line-height: 1.7"><text>
        平台发放的会员卡密在这里兑换，天数会直接加到这个账号。
      </text></view>
    </view>

    <!-- 生成 -->
    <view class="card">
      <view class="card-hd" @click="formOpen = !formOpen" hover-class="hov">
        <view class="card-title"><text>批量生成 / GENERATE</text></view>
        <text class="tiny" style="color: #0eb58a">{{ formOpen ? '收起' : '展开' }}</text>
      </view>

      <template v-if="formOpen">
        <view class="seg" style="margin-top: 4rpx">
          <view class="seg-item" :class="{ on: form.type === 'coin' }" @click="form.type = 'coin'" hover-class="hov"><text>金币卡</text></view>
          <view class="seg-item" :class="{ on: form.type === 'vip' }" @click="form.type = 'vip'" hover-class="hov"><text>会员卡</text></view>
        </view>

        <view class="row gap">
          <view class="field grow" style="margin-bottom: 0">
            <view class="label"><text>{{ form.type === 'vip' ? '时长（天）' : '面值（金币）' }}</text></view>
            <input class="input mono" v-model="form.amount" type="number" placeholder="如 100" placeholder-class="placeholder" />
          </view>
          <view class="field grow" style="margin-bottom: 0">
            <view class="label"><text>数量（1~500）</text></view>
            <input class="input mono" v-model="form.count" type="number" placeholder="如 10" placeholder-class="placeholder" />
          </view>
        </view>

        <view class="row gap" style="margin-top: 22rpx">
          <view class="field grow" style="margin-bottom: 0">
            <view class="label"><text>有效期（天，0=永久）</text></view>
            <input class="input mono" v-model="form.expires" type="number" placeholder="0" placeholder-class="placeholder" />
          </view>
          <view class="field grow" style="margin-bottom: 0">
            <view class="label"><text>批次备注</text></view>
            <input class="input" v-model="form.note" placeholder="选填" placeholder-class="placeholder" />
          </view>
        </view>

        <button class="btn btn-primary btn-block" style="margin-top: 26rpx" @click="create">生 成</button>
        <view class="tiny faint" style="margin-top: 12rpx; line-height: 1.7"><text>
          会员卡的面值＝赠送天数；金币卡的面值＝增加的金币数。生成后客户端用「卡密兑换」入口使用。
        </text>
        </view>
      </template>
    </view>

    <!-- 列表 -->
    <view class="seg">
      <view v-for="t in tabs" :key="t.key" class="seg-item" :class="{ on: filter === t.key }" @click="switchFilter(t.key)" hover-class="hov"><text>
        {{ t.name }}
      </text></view>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty"><text>{{ loading ? '加载中…' : '暂无卡密' }}</text></view>
      <view v-for="c in list" :key="c.id" class="li">
        <view class="grow">
          <view class="row between">
            <text class="code mono ellipsis" style="max-width: 62%" @click="copyOne(c.code)">{{ c.code }}</text>
            <view class="badge" :class="badgeOf(c.status)"><text>{{ statusName(c.status) }}</text></view>
          </view>
          <view class="row between" style="margin-top: 6rpx">
            <text class="li-sub">
              {{ c.kind === 'vip' ? '会员 ' + toStr(c.amount) + ' 天' : toStr(c.amount) + ' 金币' }}
              <text v-if="c.expires" class="faint"> · 至 {{ day(c.expires).slice(5) }}</text>
            </text>
            <text class="tiny faint mono">{{ day(c.created).slice(5) }}</text>
          </view>
        </view>
        <text v-if="c.status === 'unused'" class="act" @click="revoke(c)">作废</text>
      </view>

      <view v-if="list.length" class="load-more">
        <text v-if="loading" class="tiny faint">加载中…</text>
        <text v-else-if="hasMore" class="more-btn" @click="loadMore">加载更多</text>
        <text v-else class="tiny faint">共 {{ total }} 张</text>
      </view>
    </view>

    <view class="footer"><text>TAP A CODE TO COPY</text></view>
    <!-- 侧边悬浮导航 -->
    </view>
  </scroll-view>

  <!-- 底部导航（半透明悬浮） -->
  <NavRail current="/pages/redeem/list" />
</view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onShow, onPullDownRefresh, onReachBottom, onReady } from '@dcloudio/uni-app'
import { store, isLogin } from '@/utils/store.js'
import { codeList, codeCreate, codeRevoke, vipRedeem, vipCards } from '@/utils/api.js'
import { toast, toastOk, confirm, copy, toArr, toObj, toList } from '@/utils/format.js'
import { day as _day, toNum as _toNum, toStr as _toStr } from '@/utils/format.js'

/* R14：模板只能调用本文件声明的函数，这里做同名薄包装 */
function day(ts) { return _day(ts) }
function toNum(v) { return _toNum(v) }
function toStr(v) { return _toStr(v) }


/** 页面入场动画：onReady 后翻转状态触发 transition */
const entered = ref(false)
onReady(() => {
  setTimeout(() => {
    entered.value = true
  }, 30)
})

const stats = ref({})
const list = ref([])
const total = ref(0)
const page = ref(1)
const limit = 50
const loading = ref(false)
const filter = ref('')
const formOpen = ref(false)
let reqId = 0

const form = reactive({ type: 'coin', amount: '', count: '10', expires: '0', note: '' })

/* 平台卡密兑换会员 */
const vipCode = ref('')
const vipInfo = ref({ vip: false, viptime: 0 })
const vipList = ref([])

async function loadVip() {
  try {
    const r = await vipCards()
    vipInfo.value = { vip: toStr(r['vip']) == 'true', viptime: toNum(r['viptime']) }
    vipList.value = toArr(r['list'])
  } catch (e) {}
}

async function redeemVip() {
  const c = toStr(vipCode.value).trim()
  if (c == '') {
    toast('请输入卡密')
    return
  }
  try {
    await vipRedeem(c)
    toastOk('兑换成功')
    vipCode.value = ''
    await loadVip()
  } catch (e) {}
}

const tabs = [
  { key: '', name: '全部' },
  { key: 'unused', name: '可用' },
  { key: 'used', name: '已用' },
  { key: 'revoked', name: '作废' },
]

const hasMore = computed(() => list.value.length < total.value)

/** 作废数 = 总量 - 可用 - 已用，初始 stats 为空时要兜住 NaN */
const revokedCount = computed(() => {
  const n = toNum(stats.value['total'])
  const u = toNum(stats.value['unused'])
  const s = toNum(stats.value['used'])
  return Math.max(0, n - u - s)
})

function statusName(s) {
  const k = toStr(s)
  if (k == 'unused') return '未使用'
  if (k == 'used') return '已使用'
  if (k == 'revoked') return '已作废'
  if (k == 'expired') return '已过期'
  return k
}

function badgeOf(s) {
  const k = toStr(s)
  if (k == 'unused') return 'badge-ok'
  if (k == 'used') return 'badge-accent'
  if (k == 'revoked') return 'badge-danger'
  return 'badge-warn'
}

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
    const r = await codeList({ page: page.value, limit: limit, status: filter.value })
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

function loadMore() {
  if (!hasMore.value || loading.value) return
  page.value += 1
  load(false)
}

function switchFilter(k) {
  if (filter.value == k) return
  filter.value = k
  load(true)
}

async function create() {
  const amount = Math.trunc(toNum(form.amount))
  const count = Math.trunc(toNum(form.count))
  if (amount <= 0) {
    toast(form.type == 'vip' ? '请输入会员天数' : '请输入金币面值')
    return
  }
  if (count <= 0) {
    toast('请输入生成数量')
    return
  }
  if (count > 500) {
    toast('单次最多 500 张')
    return
  }

  try {
    const r = await codeCreate({
      type: form.type,
      amount: amount,
      count: count,
      note: form.note,
      expires_days: toNum(form.expires),
    })
    const raw = toList(r['list'])
    const codes = raw.map((x) => toStr(x))
    const head = codes.slice(0, 6)
    const cnt = toNum(r['count'])
    const shown = cnt > 0 ? cnt : codes.length
    uni.showModal({
      title: `已生成 ${shown} 张`,
      content: `批次 ${toStr(r['batch'])}\n\n${head.join('\n')}${codes.length > 6 ? '\n…' : ''}`,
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
  const code = toStr(c['code'])
  const ok = await confirm(`确定作废卡密 ${code} 吗？`)
  if (!ok) return
  try {
    await codeRevoke(toStr(c['id']))
    toastOk('已作废')
    load(true)
  } catch (e) {}
}

/* R18：v-for 项属性是 Any?，形参收 any | null 再转 string */
function copyOne(code) {
  const c = toStr(code)
  copy(c)
}

onShow(() => {
  loadVip()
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

.code {
  font-size: 27rpx;
  font-weight: 600;
  letter-spacing: 0.5rpx;
  color: #131a30;
  padding: 4rpx 0;
}

.act {
  font-size: 23rpx;
  color: #a51f1f;
  padding: 10rpx 16rpx;
  margin-left: 12rpx;
  border: 1rpx solid rgba(165, 31, 31, 0.45);
  border-radius: 0;
  background-color: rgba(165, 31, 31, 0.06);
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

.vip-row {
  padding: 10rpx 0;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}
</style>
