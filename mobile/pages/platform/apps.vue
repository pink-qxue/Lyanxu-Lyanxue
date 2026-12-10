<template>
  <PfPage active="apps" title="全站应用" subtitle="PLATFORM / APPLICATIONS">
    <view class="bar">
      <input
        class="input bar-input"
        v-model="kw"
        placeholder="搜 appid / 应用名"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="reload"
      />
      <button class="btn btn-sm btn-primary" @click="reload">查询</button>
    </view>

    <view class="seg">
      <view class="seg-item" :class="{ on: status === '' }" @click="setStatus('')" hover-class="hov"><text>全部</text></view>
      <view class="seg-item" :class="{ on: status === 'normal' }" @click="setStatus('normal')" hover-class="hov"><text>正常</text></view>
      <view class="seg-item" :class="{ on: status === 'frozen' }" @click="setStatus('frozen')" hover-class="hov"><text>已冻结</text></view>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty"><text>{{ loading ? 'LOADING…' : '没有匹配的应用' }}</text></view>
      <view v-for="a in list" :key="a.id" class="li" @click="open(a)" hover-class="hov">
        <view class="avatar" :class="{ frozen: a.status === 'frozen' }"><text>
          {{ initial(a.name) }}
        </text></view>
        <view class="grow">
          <view class="row" >
            <text class="li-title ellipsis" style="max-width: 62%">{{ a.name }}</text>
            <text v-if="a.status === 'frozen'" class="badge badge-danger">冻结</text>
          </view>
          <view class="li-sub"><text>{{ a.appid }} · {{ a.boss }}</text></view>
          <view class="li-sub"><text>用户 {{ a.users }} · 帖子 {{ a.posts }}</text></view>
        </view>
        <text class="faint mono">›</text>
      </view>
    </view>

    <view class="pager" v-if="total > size">
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page <= 1 }" @click="turn(-1)">上一页</button>
      <text class="tiny mono muted">{{ page }} / {{ maxPage }}</text>
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page >= maxPage }" @click="turn(1)">下一页</button>
    </view>

    <!-- 操作面板 -->
    <view v-if="cur" class="mask" @click="close" hover-class="hov">
      <view class="sheet" @click.stop hover-class="hov">
        <view class="sheet-hd">
          <view class="grow">
            <view class="sheet-title ellipsis"><text>{{ cur?.name }}</text></view>
            <view class="tiny faint mono"><text>{{ cur?.appid }}</text></view>
          </view>
          <text class="sheet-x mono" @click="close">✕</text>
        </view>

        <scroll-view scroll-y class="sheet-body">
          <view class="kv"><text class="k">归属站长</text><text class="v">{{ cur?.boss }}</text></view>
          <view class="kv"><text class="k">状态</text><text class="v">{{ cur?.status === 'frozen' ? '已冻结' : '正常' }}</text></view>
          <view class="kv" v-if="cur?.reason"><text class="k">冻结原因</text><text class="v">{{ cur?.reason }}</text></view>
          <view class="kv"><text class="k">终端用户</text><text class="v">{{ cur?.users }}</text></view>
          <view class="kv"><text class="k">社区帖子</text><text class="v">{{ cur?.posts }}</text></view>
          <view class="kv"><text class="k">创建时间</text><text class="v">{{ datetime(cur?.created) }}</text></view>

          <view class="divider"></view>
          <view class="label"><text>操作 / ACTIONS</text></view>

          <view class="field">
            <input class="input" v-model="rename" :placeholder="cur?.name" placeholder-class="placeholder" />
          </view>
          <button class="btn btn-block" style="margin-bottom: 16rpx" @click="doRename">修改应用名</button>

          <view class="field" v-if="cur?.status !== 'frozen'">
            <input class="input" v-model="reason" placeholder="冻结原因（会回传给终端用户）" placeholder-class="placeholder" />
          </view>
          <button
            class="btn btn-block"
            :class="cur?.status === 'frozen' ? '' : 'btn-danger'"
            style="margin-bottom: 16rpx"
            @click="toggleFreeze"
          >
            {{ cur?.status === 'frozen' ? '解冻该应用' : '冻结该应用' }}
          </button>

          <template v-if="owner">
            <view class="field">
              <input class="input" v-model="targetBoss" placeholder="迁移到站长账号" placeholder-class="placeholder" />
            </view>
            <button class="btn btn-block" style="margin-bottom: 16rpx" @click="transfer">迁移归属</button>
            <button class="btn btn-danger btn-block" @click="removeApp">删除应用（连带数据）</button>
          </template>
          <view v-else class="tiny faint" style="text-align: center; padding: 10rpx 0"><text>
            迁移与删除仅超级管理员可操作
          </text></view>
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
import { platformAppList, platformAppUpdate, platformAppTransfer, platformAppDelete } from '@/utils/platform-api.js'
import { isPlatformLogin, isOwner } from '@/utils/pstore.js'
import { datetime as _datetime, confirm, toast, toNum, toStr, toArr, initial as _initial } from '@/utils/format.js'

function datetime(v) { return _datetime(v) }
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
const rename = ref('')
const reason = ref('')
const targetBoss = ref('')

async function load() {
  if (!isPlatformLogin()) return
  loading.value = true
  try {
    const r = await platformAppList({ keyword: kw.value, status: status.value, page: page.value, size: size })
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

function open(a) {
  cur.value = a
  rename.value = ''
  reason.value = ''
  targetBoss.value = ''
}

function close() {
  cur.value = null
}

async function syncOne() {
  const c = cur.value
  if (c == null) return
  const r = await platformAppList({ keyword: toStr(c['appid']), page: 1, size: 5 })
  const arr = toArr(r['list'])
  const id = toStr(c['id'])
  for (let i = 0; i < arr.length; i++) {
    if (toStr(arr[i]['id']) == id) {
      cur.value = arr[i]
      break
    }
  }
  await load()
}

async function doRename() {
  const c = cur.value
  if (rename.value.trim() == '') return toast('请输入新名称')
  if (c == null) return
  try {
    await platformAppUpdate({ id: toStr(c['id']), name: rename.value.trim() })
    toast('已改名')
    rename.value = ''
    await syncOne()
  } catch (e) {}
}

async function toggleFreeze() {
  const c = cur.value
  if (c == null) return
  const frozen = toStr(c['status']) == 'frozen'
  if (!(await confirm(frozen ? '解冻后终端用户可正常访问' : '冻结后该应用下终端用户将被拒绝访问', '确认'))) return
  try {
    await platformAppUpdate({
      id: toStr(c['id']),
      status: frozen ? 'normal' : 'frozen',
      reason: frozen ? '' : (reason.value != '' ? reason.value : '违反平台规则'),
    })
    toast(frozen ? '已解冻' : '已冻结')
    await syncOne()
  } catch (e) {}
}

async function transfer() {
  const c = cur.value
  if (targetBoss.value.trim() == '') return toast('请输入目标站长账号')
  if (c == null) return
  if (!(await confirm(`将 ${toStr(c['appid'])} 迁移给 ${targetBoss.value}？`, '迁移应用'))) return
  try {
    await platformAppTransfer(toStr(c['id']), targetBoss.value.trim())
    toast('已迁移')
    targetBoss.value = ''
    await syncOne()
  } catch (e) {}
}

async function removeApp() {
  const c = cur.value
  if (c == null) return
  if (!(await confirm(`删除 ${toStr(c['appid'])} 会连带清除其用户、订单、卡密、帖子等全部数据，不可恢复。`, '危险操作'))) return
  try {
    await platformAppDelete(toStr(c['id']))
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

.avatar.frozen {
  background-color: rgba(165, 31, 31, 0.08);
  color: #a51f1f;
  border-color: rgba(165, 31, 31, 0.4);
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

.kv {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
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
  flex-shrink: 0;
}

.kv .v {
  text-align: right;
  word-break: break-all;
}
</style>
