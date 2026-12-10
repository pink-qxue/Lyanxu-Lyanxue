<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page">    <view v-if="!hasUser" class="empty"><text>{{ loading ? '加载中…' : '用户不存在' }}</text></view>

    <template v-else>
      <!-- 基本信息 -->
      <view class="card">
        <view class="row">
          <view class="avatar big"><text>{{ initial(orText(u.name, toStr(u.user))) }}</text></view>
          <view class="grow">
            <view class="row between">
              <text class="name ellipsis" style="max-width: 60%">{{ u.name }}</text>
              <text class="tiny faint mono">{{ u.status === 'disabled' ? '已禁用' : '正常' }}</text>
            </view>
            <view class="tiny faint mono" style="margin-top: 4rpx"><text>{{ u.user }}</text></view>
            <view class="row" style="margin-top: 10rpx">
              <view class="badge" :class="u.vip === 'true' ? 'badge-accent' : ''"><text>
                {{ u.vip === 'true' ? '会员 · ' + vipDays + ' 天' : '普通用户' }}
              </text></view>
              <view v-if="u.ban === 'true'" class="badge badge-danger"><text>封禁至 {{ day(u.bantime).slice(5) }}</text></view>
            </view>
          </view>
        </view>

        <view class="divider"></view>

        <view class="kv">
          <text class="k">金币</text>
          <text class="v mono strong">{{ u.coin }}</text>
        </view>
        <view class="kv">
          <text class="k">注册时间</text>
          <text class="v mono">{{ datetime(u.join) }}</text>
        </view>
        <view class="kv">
          <text class="k">邮箱</text>
          <text class="v mono ellipsis">{{ orText(u.email, '—') }}</text>
        </view>
        <view class="kv">
          <text class="k">QQ</text>
          <text class="v mono">{{ orText(u.QQ, '—') }}</text>
        </view>
        <view class="kv">
          <text class="k">签名</text>
          <text class="v ellipsis">{{ orText(u.autograph, '—') }}</text>
        </view>
      </view>

      <!-- 操作 -->
      <view class="card">
        <view class="card-hd"><view class="card-title"><text>操作 / ACTIONS</text></view></view>
        <view class="grid-2">
          <view class="cell op" @click="coinDialog('plus')" hover-class="hov">
            <view class="op-name"><text>增加金币</text></view>
            <view class="tiny faint"><text>手动充值</text></view>
          </view>
          <view class="cell op" @click="coinDialog('reduce')" hover-class="hov">
            <view class="op-name"><text>扣除金币</text></view>
            <view class="tiny faint"><text>余额不足会失败</text></view>
          </view>
          <view class="cell op" @click="vipSheet" hover-class="hov">
            <view class="op-name"><text>调整会员</text></view>
            <view class="tiny faint"><text>按天增加 / 减少</text></view>
          </view>
          <view class="cell op" @click="banSheet" hover-class="hov">
            <view class="op-name"><text>{{ u.ban === 'true' ? '解除封禁' : '封禁账号' }}</text></view>
            <view class="tiny faint"><text>按天封禁</text></view>
          </view>
        </view>
        <button class="btn btn-danger btn-block" style="margin-top: 18rpx" @click="removeUser">删除该用户</button>
      </view>

      <!-- 金币流水 -->
      <view class="card card-flat">
        <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
          <view class="card-title"><text>金币流水</text></view>
          <text class="tiny faint">近 20 条</text>
        </view>
        <view v-if="!coins.length" class="empty" style="padding: 40rpx 0"><text>暂无流水</text></view>
        <view v-for="c in coins" :key="c.id" class="li">
          <view class="grow">
            <view class="row between">
              <text class="small strong">{{ typeName(c.type) }}</text>
              <text class="mono small" :style="{ color: deltaColor(c.delta) }">
                {{ toNum(c.delta) > 0 ? '+' : '' }}{{ c.delta }}
              </text>
            </view>
            <view class="row between" style="margin-top: 4rpx">
              <text class="li-sub ellipsis" style="max-width: 60%">{{ orText(c.memo, '—') }}</text>
              <text class="tiny faint mono">余 {{ c.balance }} · {{ datetime(c.time).slice(5, 16) }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 订单 -->
      <view class="card card-flat">
        <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
          <view class="card-title"><text>购买记录</text></view>
          <text class="tiny faint">近 20 条</text>
        </view>
        <view v-if="!orders.length" class="empty" style="padding: 40rpx 0"><text>暂无订单</text></view>
        <view v-for="o in orders" :key="o.id" class="li">
          <view class="grow">
            <view class="row between">
              <text class="small strong ellipsis" style="max-width: 65%">{{ o.name }}</text>
              <text class="mono small">{{ o.paid }} 币</text>
            </view>
            <view class="tiny faint mono" style="margin-top: 4rpx"><text>{{ datetime(o.time) }}</text></view>
          </view>
        </view>
      </view>
    </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onLoad } from '@dcloudio/uni-app'
import { userDetails, userCoin, userVip, userBan, userDelete } from '@/utils/api.js'
import { toastOk, toast, confirm, alert, daysLeft, toArr, toObj } from '@/utils/format.js'
import { datetime as _datetime, day as _day, toStr as _toStr, toNum as _toNum, orText as _orText, initial as _initial } from '@/utils/format.js'

/* R14：模板只能调用本文件声明的函数，这里做同名薄包装 */
function datetime(ts) { return _datetime(ts) }
function day(ts) { return _day(ts) }
function toStr(v) { return _toStr(v) }
function toNum(v) { return _toNum(v) }
function orText(v, def) { return _orText(v, def) }
function initial(v) { return _initial(v) }

const username = ref('')
const u = ref({})
const coins = ref([])
const orders = ref([])
const loading = ref(false)
/** u 改为非空对象后，用 user 字段判「用户不存在」 */
const hasUser = computed(() => toStr(u.value['user']) != '')
const vipDays = ref(0)

/** 脚本里统一从这里取当前用户对象 */
function body() {
  return u.value
}

function typeName(t) {
  const k = toStr(t)
  if (k == 'admin') return '站长调整'
  if (k == 'redeem') return '卡密兑换'
  if (k == 'sign') return '签到奖励'
  if (k == 'shop') return '商城消费'
  if (k == 'register') return '注册奖励'
  if (k == 'refund') return '退款返还'
  return k == '' ? '变动' : k
}

function deltaColor(d) {
  return toNum(d) > 0 ? '#2f6b3f' : '#a51f1f'
}

async function load() {
  loading.value = true
  try {
    const r = await userDetails(username.value)
    const raw = r['user']
    u.value = toObj(raw)
    const ub = toObj(raw)
    coins.value = toArr(r['coins'])
    orders.value = toArr(r['orders'])
    // 每次操作后都重算，否则加完会员卡片上的天数还是旧的
    vipDays.value = toStr(ub['vip']) == 'true' ? daysLeft(ub['viptime']) : 0
  } catch (e) {
  } finally {
    loading.value = false
  }
}

/* ---------------- 金币 ----------------（R15：回调体结尾须 void 启动器） */
function doCoin(type, n) {
  doCoinAsync(type, n)
}

async function doCoinAsync(type, n) {
  try {
    await userCoin(username.value, type, n)
    toastOk(type == 'plus' ? `已增加 ${n}` : `已扣除 ${n}`)
    load()
  } catch (e) {}
}

function coinDialog(type) {
  const plus = type == 'plus'
  uni.showModal({
    title: plus ? '增加金币' : '扣除金币',
    editable: true,
    placeholderText: '请输入数量',
    success: (r) => {
      if (!r.confirm) return
      const n = Math.trunc(toNum(r.content))
      if (n <= 0) {
        toast('请输入正整数')
        return
      }
      doCoin(type, n)
    },
  })
}

/* ---------------- 会员 ---------------- */
/* 索引 → 动作，避免 tapIndex 和两套数组对不上 */

const VIP_ACTIONS = [
  { name: '增加 7 天', type: 'plus', days: 7 },
  { name: '增加 30 天', type: 'plus', days: 30 },
  { name: '增加 365 天', type: 'plus', days: 365 },
  { name: '减少 7 天', type: 'reduce', days: 7 },
  { name: '清空会员', type: 'clear', days: 0 },
]

function doVip(act) {
  doVipAsync(act)
}

async function doVipAsync(act) {
  try {
    if (act.type == 'clear') {
      const ok = await confirm('确定要清空该用户的会员时长吗？')
      if (!ok) return
      // 减少的天数远超剩余时长 → 后端把到期时间置空，等价于清空会员
      await userVip(username.value, 'reduce', 'd', 36500)
    } else {
      await userVip(username.value, act.type, 'd', act.days)
    }
    toastOk('已处理')
    load()
  } catch (e) {}
}

function vipSheet() {
  uni.showActionSheet({
    itemList: VIP_ACTIONS.map((a) => a.name),
    success: (r) => {
      const i = r.tapIndex
      if (i < 0 || i >= VIP_ACTIONS.length) return
      doVip(VIP_ACTIONS[i])
    },
  })
}

/* ---------------- 封禁 ---------------- */

const BAN_DAYS = [1, 7, 30]

function doBan(days) {
  doBanAsync(days)
}

async function doBanAsync(days) {
  try {
    await userBan(username.value, days)
    toastOk(days > 0 ? `已封禁 ${days} 天` : '已解封')
    load()
  } catch (e) {}
}

function banSheet() {
  const banned = toStr(body()['ban']) == 'true'
  // 索引 0 固定是「解除封禁」（已封禁时）/「封禁 1 天」（未封禁时）
  const actions = []
  if (banned) {
    actions.push({ name: '解除封禁', days: 0 })
    BAN_DAYS.forEach((d) => {
      actions.push({ name: '改为封禁 ' + d.toString() + ' 天', days: d })
    })
  } else {
    BAN_DAYS.forEach((d) => {
      actions.push({ name: '封禁 ' + d.toString() + ' 天', days: d })
    })
    actions.push({ name: '解除封禁', days: 0 })
  }

  uni.showActionSheet({
    itemList: actions.map((a) => a.name),
    success: (r) => {
      const i = r.tapIndex
      if (i < 0 || i >= actions.length) return
      doBan(actions[i].days)
    },
  })
}

/* ---------------- 删除 ---------------- */
async function removeUser() {
  const uname = toStr(body()['user'])
  const ok = await confirm(`删除后该用户的金币与订单记录会一起清空，不可恢复。\n确定删除「${uname}」吗？`, '危险操作')
  if (!ok) return
  try {
    await userDelete(username.value)
    toastOk('已删除')
    setTimeout(() => uni.navigateBack(), 500)
  } catch (e) {}
}

onLoad((q) => {
  const o = q
  username.value = orText(decodeURIComponent(orText(o['user'], '')), '')
  if (username.value == '') {
    alert('缺少用户参数')
    return
  }
  load()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.avatar.big {
  width: 92rpx;
  height: 92rpx;
  font-size: 36rpx;
}

.name {
  font-size: 32rpx;
  font-weight: 700;
}

.kv {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 6rpx 0;
}

.k {
  font-size: 24rpx;
  color: #9a9e90;
}

.v {
  font-size: 25rpx;
  flex: 1;
  text-align: right;
}

.op {
  background-color: #e7ebf4;
  border: 1rpx solid rgba(20, 22, 15, 0.12);
  border-radius: 0;
  padding: 20rpx;
}

.op-name {
  font-size: 28rpx;
  font-weight: 600;
  margin-bottom: 2rpx;
}
</style>
