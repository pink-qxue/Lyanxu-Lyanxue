<template>
  <view class="page" :class="themeCls" >
    <view class="bar">
      <input
        class="input bar-input"
        v-model="kw"
        placeholder="搜用户名"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="reload"
      />
      <button class="btn btn-sm btn-primary" @click="reload">查询</button>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty"><text>{{ loading ? 'LOADING…' : '没有匹配的用户' }}</text></view>
      <view v-for="u in list" :key="u.id" class="li">
        <view class="avatar"><text>{{ initial(u.username) }}</text></view>
        <view class="grow">
          <view class="row" >
            <text class="li-title ellipsis" style="max-width: 55%">{{ u.username }}</text>
            <text v-if="u.vip === 'true'" class="badge badge-accent">会员</text>
            <text v-if="u.status === 'banned'" class="badge badge-danger">封禁</text>
          </view>
          <view class="li-sub"><text>{{ orText(u.app, '—') }}</text></view>
          <view class="li-sub"><text>金币 {{ u.coins }} · {{ day(u.created) }}</text></view>
        </view>
        <button
          class="btn btn-sm"
          :class="u.status === 'banned' ? '' : 'btn-danger'"
          @click="toggle(u)"
        >
          {{ u.status === 'banned' ? '解封' : '封禁' }}
        </button>
      </view>
    </view>

    <view class="pager" v-if="total > size">
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page <= 1 }" @click="turn(-1)">上一页</button>
      <text class="tiny mono muted">{{ page }} / {{ maxPage }}</text>
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page >= maxPage }" @click="turn(1)">下一页</button>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { platformUserList, platformUserUpdate } from '@/utils/platform-api.js'
import { day as _day, confirm, toast, toNum, toStr, toArr, toObj, orText as _orText, initial as _initial } from '@/utils/format.js'

function day(v) { return _day(v) }
function orText(v, def) { return _orText(v, def) }
function initial(v) { return _initial(v) }

const kw = ref('')
const appid = ref('')
const page = ref(1)
const size = 20
const total = ref(0)
const list = ref([])
const loading = ref(false)

const maxPage = computed(() => Math.max(1, Math.ceil(total.value / size)))

async function load() {
  loading.value = true
  try {
    const r = await platformUserList({ keyword: kw.value, appid: appid.value, page: page.value, size })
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

async function doToggle( u) {
  const ban = toStr(u['status']) != 'banned'
  const name = toStr(u['username'])
  if (!(await confirm(ban ? `封禁 ${name} 后该用户将无法登录应用` : `解封 ${name}？`, '确认'))) return
  try {
    await platformUserUpdate({ id: u['id'], status: ban ? 'banned' : 'active' })
    toast(ban ? '已封禁' : '已解封')
    await load()
  } catch (e) {}
}

function toggle( u) {
  doToggle(toObj(u))
}

function doRefresh() {
  load().then(() => {
    uni.stopPullDownRefresh()
  })
}

onLoad((q) => {
  if (q != null) {
    const o = q
    if (o['appid'] != null) appid.value = toStr(o['appid'])
  }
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
</style>
