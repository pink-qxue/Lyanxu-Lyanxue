<template>
  <PfPage active="bosses" title="站长管理" subtitle="PLATFORM / STATION MASTERS">
    <!-- 搜索 + 筛选 -->
    <view class="bar">
      <input
        class="input bar-input"
        v-model="kw"
        placeholder="搜账号 / 邮箱 / QQ"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="reload"
      />
      <button class="btn btn-sm btn-primary" @click="reload">查询</button>
    </view>

    <view class="seg">
      <view class="seg-item" :class="{ on: status === '' }" @click="setStatus('')" hover-class="hov"><text>全部</text></view>
      <view class="seg-item" :class="{ on: status === 'active' }" @click="setStatus('active')" hover-class="hov"><text>正常</text></view>
      <view class="seg-item" :class="{ on: status === 'disabled' }" @click="setStatus('disabled')" hover-class="hov"><text>已禁用</text></view>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty"><text>{{ loading ? 'LOADING…' : '没有匹配的站长' }}</text></view>
      <view v-for="b in list" :key="b.id" class="li" @click="open(b)" hover-class="hov">
        <view class="avatar"><text>{{ initial(b.username) }}</text></view>
        <view class="grow">
          <view class="row gap" >
            <text class="li-title ellipsis" style="max-width: 60%">{{ b.username }}</text>
            <text v-if="b.member === 'true'" class="badge badge-accent">会员</text>
          </view>
          <view class="li-sub"><text>{{ orText(b.email, '未填邮箱') }} · {{ b.apps }} 个应用</text></view>
        </view>
        <view class="badge" :class="b.status === 'disabled' ? 'badge-danger' : 'badge-ok'"><text>
          {{ b.status === 'disabled' ? '禁用' : '正常' }}
        </text></view>
      </view>
    </view>

    <view class="pager" v-if="total > size">
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page <= 1 }" @click="turn(-1)">上一页</button>
      <text class="tiny mono muted">{{ page }} / {{ maxPage }}</text>
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page >= maxPage }" @click="turn(1)">下一页</button>
    </view>

    <!-- ================= 详情面板 ================= -->
    <view v-if="cur" class="mask" @click="close" hover-class="hov">
      <view class="sheet" @click.stop hover-class="hov">
        <view class="sheet-hd">
          <view class="grow">
            <view class="sheet-title"><text>{{ cur?.username }}</text></view>
            <view class="tiny faint mono"><text>ID {{ cur?.id }}</text></view>
          </view>
          <text class="sheet-x mono" @click="close">✕</text>
        </view>

        <scroll-view scroll-y class="sheet-body">
          <view v-if="detailLoading" class="empty"><text>读取中…</text></view>

          <template v-else-if="detail">
            <!-- 统计四格 -->
            <view class="grid-2" style="margin-bottom: 18rpx">
              <view class="cell-box">
                <view class="metric-num mono"><text>{{ statApps }}</text></view>
                <view class="tiny faint"><text>应用</text></view>
              </view>
              <view class="cell-box">
                <view class="metric-num mono"><text>{{ statUsers }}</text></view>
                <view class="tiny faint"><text>终端用户</text></view>
              </view>
              <view class="cell-box">
                <view class="metric-num mono"><text>{{ statCoins }}</text></view>
                <view class="tiny faint"><text>金币总量</text></view>
              </view>
              <view class="cell-box">
                <view class="metric-num mono"><text>¥{{ statRevenue }}</text></view>
                <view class="tiny faint"><text>会员收入</text></view>
              </view>
            </view>

            <!-- 资料 -->
            <view class="kv"><text class="k">状态</text><text class="v">{{ cur?.status === 'disabled' ? '已禁用' : '正常' }}</text></view>
            <view class="kv"><text class="k">邮箱</text><text class="v">{{ dEmail }}</text></view>
            <view class="kv"><text class="k">QQ</text><text class="v">{{ dQq }}</text></view>
            <view class="kv"><text class="k">会员到期</text><text class="v">{{ dVip }}</text></view>
            <view class="kv"><text class="k">注册时间</text><text class="v">{{ dCreated }}</text></view>
            <view class="kv"><text class="k">帖子 / 反馈</text><text class="v">{{ statPosts }} / {{ statFeedbacks }}</text></view>

            <view class="divider"></view>

            <!-- 名下应用 -->
            <view class="label"><text>名下应用 / APPS</text></view>
            <view v-if="!dApps.length" class="tiny faint" style="padding: 10rpx 0"><text>没有应用</text></view>
            <view v-for="a in dApps" :key="a.id" class="app-row">
              <view class="grow">
                <view class="small ellipsis"><text>{{ a.name }}</text></view>
                <view class="tiny faint mono"><text>{{ a.appid }}</text></view>
              </view>
              <view class="badge" :class="a.status === 'frozen' ? 'badge-danger' : ''"><text>
                {{ a.status === 'frozen' ? '冻结' : '正常' }}
              </text></view>
              <button class="btn btn-sm btn-ghost" @click="toggleFreeze(a)">
                {{ a.status === 'frozen' ? '解冻' : '冻结' }}
              </button>
            </view>

            <view class="divider"></view>

            <!-- 操作 -->
            <view class="label"><text>操作 / ACTIONS</text></view>

            <view class="field">
              <input class="input" v-model="newPass" placeholder="重置密码（至少 6 位）" placeholder-class="placeholder" />
            </view>
            <button class="btn btn-block" style="margin-bottom: 16rpx" @click="resetPass">重置密码</button>

            <view class="field">
              <input class="input" v-model="vipDays" type="number" placeholder="会员天数，负数为扣减" placeholder-class="placeholder" />
            </view>
            <button class="btn btn-block" style="margin-bottom: 16rpx" @click="adjustVip">调整会员时长</button>

            <button
              class="btn btn-block"
              :style="{ marginBottom: '16rpx' }"
              @click="toggleStatus"
            >
              {{ cur?.status === 'disabled' ? '启用该站长' : '禁用该站长' }}
            </button>

            <button v-if="owner" class="btn btn-danger btn-block" @click="removeBoss">删除站长（不可恢复）</button>
            <view v-else class="tiny faint" style="text-align: center; padding: 10rpx 0"><text>删除站长仅超级管理员可操作</text></view>
          </template>
        </scroll-view>
      </view>
    </view>
  </PfPage>
</template>

<script setup>
import { useNavTheme } from '@/utils/theme.js'
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import PfPage from '@/components/PfPage.vue'
import {
  bossList,
  bossDetails,
  bossUpdate,
  bossPassword,
  bossVip,
  bossDelete,
  platformAppUpdate,
} from '@/utils/platform-api.js'
import { isPlatformLogin, isOwner } from '@/utils/pstore.js'
import { day, datetime, confirm, toast, toNum, toStr, toArr, toObj, orText as _orText, initial as _initial } from '@/utils/format.js'

function orText(v, def) { return _orText(v, def) }
function initial(v) { return _initial(v) }

const owner = computed(() => isOwner())

const kw = ref('')
const status = ref('')
const page = ref(1)
const size = 20
const total = ref(0)
const list = ref([])
const loading = ref(false)

const maxPage = computed(() => Math.max(1, Math.ceil(total.value / size)))

const cur = ref(null)
const detail = ref(null)
const detailLoading = ref(false)
const newPass = ref('')
const vipDays = ref('')

/** 详情里的 stats / boss 是嵌套对象，脚本里只能按索引取，收成小函数 */
function dRoot() {
  return detail.value == null ? ({}) : (detail.value)
}

function dStats() {
  return toObj(dRoot()['stats'])
}

function dBoss() {
  return toObj(dRoot()['boss'])
}

const statApps = computed(() => toNum(dStats()['apps']))
const statUsers = computed(() => toNum(dStats()['users']))
const statCoins = computed(() => toNum(dStats()['coins']))
const statRevenue = computed(() => toNum(dStats()['revenue']))
const statPosts = computed(() => toNum(dStats()['posts']))
const statFeedbacks = computed(() => toNum(dStats()['feedbacks']))

const dEmail = computed(() => orText(dBoss()['email'], '—'))
const dQq = computed(() => orText(dBoss()['qq'], '—'))
const dVip = computed(() => toNum(dBoss()['vip_time']) > 0 ? day(dBoss()['vip_time']) : '非会员')
const dCreated = computed(() => datetime(dBoss()['created']))
const dApps = computed(() => toArr(dRoot()['apps']))

async function load() {
  if (!isPlatformLogin()) return
  loading.value = true
  try {
    const r = await bossList({ keyword: kw.value, status: status.value, page: page.value, size: size })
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

function setStatus(s) {
  status.value = s
  reload()
}

function turn(d) {
  const next = page.value + d
  if (next < 1 || next > maxPage.value) return
  page.value = next
  load()
}

async function open(b) {
  cur.value = b
  detail.value = null
  detailLoading.value = true
  newPass.value = ''
  vipDays.value = ''
  try {
    detail.value = await bossDetails(toStr(b['id']))
  } catch (e) {
  } finally {
    detailLoading.value = false
  }
}

function close() {
  cur.value = null
  detail.value = null
}

async function refreshDetail() {
  const c = cur.value
  if (c == null) return
  try {
    detail.value = await bossDetails(toStr(c['id']))
    const r = await bossList({ keyword: toStr(c['username']), page: 1, size: 5 })
    const fresh = toArr(r['list'])
    const id = toStr(c['id'])
    for (let i = 0; i < fresh.length; i++) {
      if (toStr(fresh[i]['id']) == id) {
        cur.value = fresh[i]
        break
      }
    }
  } catch (e) {}
}

async function resetPass() {
  if (newPass.value.length < 6) return toast('密码不能少于 6 位')
  const c = cur.value
  if (c == null) return
  if (!(await confirm(`确定为 ${toStr(c['username'])} 重置密码？`, '重置密码'))) return
  try {
    await bossPassword(toStr(c['id']), newPass.value)
    toast('密码已重置')
    newPass.value = ''
  } catch (e) {}
}

async function adjustVip() {
  const d = Math.trunc(toNum(vipDays.value))
  if (d == 0) return toast('请输入天数（可负）')
  const c = cur.value
  if (c == null) return
  try {
    await bossVip(toStr(c['id']), d)
    vipDays.value = ''
    await refreshDetail()
  } catch (e) {}
}

async function toggleStatus() {
  const c = cur.value
  if (c == null) return
  const next = toStr(c['status']) == 'disabled' ? 'active' : 'disabled'
  if (!(await confirm(next == 'disabled' ? '禁用后该站长将无法登录后台' : '恢复该站长登录权限？', '确认'))) return
  try {
    await bossUpdate({ id: toStr(c['id']), status: next })
    toast(next == 'disabled' ? '已禁用' : '已启用')
    await refreshDetail()
    await load()
  } catch (e) {}
}

async function toggleFreeze(a) {
  const frozen = toStr(a['status']) == 'frozen'
  if (!(await confirm(frozen ? '解冻后终端用户可正常访问' : '冻结后该应用下终端用户将被拒绝访问', '确认'))) return
  try {
    await platformAppUpdate({ id: toStr(a['id']), status: frozen ? 'normal' : 'frozen', reason: frozen ? '' : '平台暂停服务' })
    toast(frozen ? '已解冻' : '已冻结')
    await refreshDetail()
  } catch (e) {}
}

async function removeBoss() {
  const c = cur.value
  if (c == null) return
  if (!(await confirm(`删除 ${toStr(c['username'])} 后不可恢复，其名下应用也会一并处理。确定继续？`, '危险操作'))) return
  try {
    await bossDelete(toStr(c['id']))
    toast('已删除')
    close()
    await load()
  } catch (e) {}
}

onShow(() => {
  if (isPlatformLogin() && !list.value.length) load()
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

.mask {
  position: fixed;
  inset: 0;
  z-index: 800;
  background-color: rgba(20, 22, 15, 0.42);
  display: flex;
  flex-direction: row;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  max-height: 0;
  background-color: #eaeef7;
  border-top: 3rpx solid #0eb58a;
  display: flex;
  flex-direction: column;
}

.sheet-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 24rpx 26rpx 18rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.12);
}

.sheet-title {
  font-size: 32rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
}

.sheet-x {
  font-size: 30rpx;
  color: #6b6f62;
  padding: 8rpx 12rpx;
}

.sheet-body {
  padding: 22rpx 26rpx 40rpx;
  flex: 1;
  overflow: hidden;
}

.metric-num {
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1.15;
}

.kv {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 13rpx 0;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
  font-size: 25rpx;
}

.kv .k {
  color: #9a9e90;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  font-size: 22rpx;
  letter-spacing: 0.8rpx;
}

.kv .v {
  color: #131a30;
}

.app-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 14rpx 0;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}
</style>
