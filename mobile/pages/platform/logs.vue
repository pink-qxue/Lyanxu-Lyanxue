<template>
  <view class="page" :class="themeCls" >
    <view class="bar">
      <input
        class="input bar-input"
        v-model="kw"
        placeholder="搜操作人 / 对象 / 详情"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="reload"
      />
      <button class="btn btn-sm btn-primary" @click="reload">查询</button>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty"><text>{{ loading ? 'LOADING…' : '暂无日志' }}</text></view>
      <view v-for="l in list" :key="l.id" class="log">
        <view class="row between">
          <text class="log-act mono" :class="tone(l.action)">{{ actionText(l.action) }}</text>
          <text class="tiny faint mono">{{ datetime(l.time) }}</text>
        </view>
        <view class="log-who small">
          <text class="strong">{{ l.actor }}</text>
          <text class="faint"> → </text>
          <text>{{ orText(l.target_name, orText(l.target_id, '—')) }}</text>
        </view>
        <view v-if="l.detail" class="log-detail tiny faint"><text>{{ l.detail }}</text></view>
        <view class="log-ip tiny faint mono"><text>{{ orText(l.ip, '—') }}</text></view>
      </view>
    </view>

    <view class="pager" v-if="total > size">
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page <= 1 }" @click="turn(-1)">上一页</button>
      <text class="tiny mono muted">{{ page }} / {{ maxPage }}</text>
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page >= maxPage }" @click="turn(1)">下一页</button>
    </view>

    <button v-if="owner" class="btn btn-danger btn-block" style="margin-top: 20rpx" @click="clearAll">
      清空全部日志
    </button>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { platformLogs, platformLogClear } from '@/utils/platform-api.js'
import { isOwner } from '@/utils/pstore.js'
import { datetime as _datetime, confirm, toast, toNum, toStr, toArr, orText as _orText } from '@/utils/format.js'

function datetime(v) { return _datetime(v) }
function orText(v, def) { return _orText(v, def) }

const owner = computed(() => isOwner())

const kw = ref('')
const page = ref(1)
const size = 30
const total = ref(0)
const list = ref([])
const loading = ref(false)

const maxPage = computed(() => Math.max(1, Math.ceil(total.value / size)))

const ACTION_TEXT = {
  'platform.login': '平台登录',
  'platform.password': '修改密码',
  'platform.admin.create': '新建平台账号',
  'platform.admin.update': '修改平台账号',
  'platform.admin.delete': '删除平台账号',
  'boss.freeze': '禁用站长',
  'boss.update': '修改站长',
  'boss.password': '重置站长密码',
  'boss.vip': '调整站长会员',
  'boss.create': '新建站长',
  'boss.delete': '删除站长',
  'app.freeze': '冻结应用',
  'app.unfreeze': '解冻应用',
  'app.update': '修改应用',
  'app.transfer': '迁移应用',
  'app.delete': '删除应用',
  'user.ban': '封禁用户',
  'user.unban': '解封用户',
  'square.flag': '社区标记',
  'square.board.create': '新建板块',
  'square.board.delete': '删除板块',
}

function actionText(a) {
  const k = toStr(a)
  const v = ACTION_TEXT[k]
  return v != null ? toStr(v) : k
}

function tone(a) {
  const k = toStr(a)
  if (/delete|freeze|ban/.test(k)) return 'bad'
  if (/create|unfreeze|unban/.test(k)) return 'ok'
  if (/login|password/.test(k)) return 'muted'
  return ''
}

async function load() {
  loading.value = true
  try {
    const r = await platformLogs({ keyword: kw.value, page: page.value, size })
    list.value = toArr(r['list'])
    total.value = toNum(r['total'])
  } catch (e) {
  } finally {
    loading.value = false
  }
}

function reload() {
  page.value = 1
  load()
}

function turn( d) {
  const next = page.value + d
  if (next < 1 || next > maxPage.value) return
  page.value = next
  load()
}

async function doClearAll() {
  if (!(await confirm('清空后无法恢复，确定？', '危险操作'))) return
  try {
    await platformLogClear()
    toast('已清空')
    reload()
  } catch (e) {}
}

function clearAll() {
  doClearAll()
}

function doRefresh() {
  load().then(() => {
    uni.stopPullDownRefresh()
  })
}

onLoad((_o) => {
  load()
})
onPullDownRefresh(() => {
  doRefresh()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.bar {
  display: flex;
  flex-direction: row;
  margin-bottom: 16rpx;
}

.bar-input {
  flex: 1;
  height: 76rpx;
}

.pager {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  padding: 20rpx 0;
}

.log {
  padding: 20rpx 24rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.log-act {
  font-size: 21rpx;
  letter-spacing: 1rpx;
  color: #131a30;
}

.log-act.bad {
  color: #a51f1f;
}

.log-act.ok {
  color: #2f6b3f;
}

.log-act.muted {
  color: #6b6f62;
}

.log-who {
  margin-top: 8rpx;
}

.log-detail {
  margin-top: 6rpx;
  word-break: break-all;
}

.log-ip {
  margin-top: 4rpx;
}
</style>
