<template>
  <view class="page">
    <view v-if="!u" class="empty">{{ loading ? '加载中…' : '用户不存在' }}</view>

    <template v-else>
      <!-- 基本信息 -->
      <view class="card">
        <view class="row">
          <view class="avatar big">{{ (u.name || u.user || '?').slice(0, 1) }}</view>
          <view class="grow">
            <view class="row between">
              <text class="name ellipsis" style="max-width: 60%">{{ u.name }}</text>
              <text class="tiny faint mono">{{ u.status === 'disabled' ? '已禁用' : '正常' }}</text>
            </view>
            <view class="tiny faint mono" style="margin-top: 4rpx">{{ u.user }}</view>
            <view class="row" style="gap: 8rpx; margin-top: 10rpx">
              <view class="badge" :class="u.vip === 'true' ? 'badge-accent' : ''">
                {{ u.vip === 'true' ? '会员 · ' + vipDays + ' 天' : '普通用户' }}
              </view>
              <view v-if="u.ban === 'true'" class="badge badge-danger">封禁至 {{ day(u.bantime).slice(5) }}</view>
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
          <text class="v mono ellipsis">{{ u.email || '—' }}</text>
        </view>
        <view class="kv">
          <text class="k">QQ</text>
          <text class="v mono">{{ u.QQ || '—' }}</text>
        </view>
        <view class="kv">
          <text class="k">签名</text>
          <text class="v ellipsis">{{ u.autograph || '—' }}</text>
        </view>
      </view>

      <!-- 操作 -->
      <view class="card">
        <view class="card-hd"><view class="card-title">操作 / ACTIONS</view></view>
        <view class="grid-2">
          <view class="cell op" @click="coinDialog('plus')">
            <view class="op-name">增加金币</view>
            <view class="tiny faint">手动充值</view>
          </view>
          <view class="cell op" @click="coinDialog('reduce')">
            <view class="op-name">扣除金币</view>
            <view class="tiny faint">余额不足会失败</view>
          </view>
          <view class="cell op" @click="vipSheet">
            <view class="op-name">调整会员</view>
            <view class="tiny faint">按天增加 / 减少</view>
          </view>
          <view class="cell op" @click="banSheet">
            <view class="op-name">{{ u.ban === 'true' ? '解除封禁' : '封禁账号' }}</view>
            <view class="tiny faint">按天封禁</view>
          </view>
        </view>
        <button class="btn btn-danger btn-block" style="margin-top: 18rpx" @click="removeUser">删除该用户</button>
      </view>

      <!-- 金币流水 -->
      <view class="card card-flat">
        <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
          <view class="card-title">金币流水</view>
          <text class="tiny faint">近 20 条</text>
        </view>
        <view v-if="!coins.length" class="empty" style="padding: 40rpx 0">暂无流水</view>
        <view v-for="c in coins" :key="c.id" class="li">
          <view class="grow">
            <view class="row between">
              <text class="small strong">{{ typeName(c.type) }}</text>
              <text class="mono small" :style="{ color: deltaColor(c.delta) }">
                {{ Number(c.delta) > 0 ? '+' : '' }}{{ c.delta }}
              </text>
            </view>
            <view class="row between" style="margin-top: 4rpx">
              <text class="li-sub ellipsis" style="max-width: 60%">{{ c.memo || '—' }}</text>
              <text class="tiny faint mono">余 {{ c.balance }} · {{ datetime(c.time).slice(5, 16) }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 订单 -->
      <view class="card card-flat">
        <view class="card-hd" style="padding: 24rpx 26rpx 0; margin-bottom: 8rpx">
          <view class="card-title">购买记录</view>
          <text class="tiny faint">近 20 条</text>
        </view>
        <view v-if="!orders.length" class="empty" style="padding: 40rpx 0">暂无订单</view>
        <view v-for="o in orders" :key="o.id" class="li">
          <view class="grow">
            <view class="row between">
              <text class="small strong ellipsis" style="max-width: 65%">{{ o.name }}</text>
              <text class="mono small">{{ o.paid }} 币</text>
            </view>
            <view class="tiny faint mono" style="margin-top: 4rpx">{{ datetime(o.time) }}</view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { userDetails, userCoin, userVip, userBan, userDelete } from '@/utils/api.js'
import { toastOk, toast, confirm, alert, datetime, day, daysLeft } from '@/utils/format.js'

const username = ref('')
const u = ref(null)
const coins = ref([])
const orders = ref([])
const loading = ref(false)
const vipDays = ref(0)

const TYPE = {
  admin: '站长调整',
  redeem: '卡密兑换',
  sign: '签到奖励',
  shop: '商城消费',
  register: '注册奖励',
  refund: '退款返还',
}

const typeName = (t) => TYPE[t] || t || '变动'
const deltaColor = (d) => (Number(d) > 0 ? '#128a52' : '#c62f2f')

async function load() {
  loading.value = true
  try {
    const r = await userDetails(username.value)
    u.value = r.user
    coins.value = r.coins || []
    orders.value = r.orders || []
    vipDays.value = daysLeft(r.user?.viptime)
  } catch (e) {
  } finally {
    loading.value = false
  }
}

/* ---------------- 金币 ---------------- */
function coinDialog(type) {
  const plus = type === 'plus'
  uni.showModal({
    title: plus ? '增加金币' : '扣除金币',
    editable: true,
    placeholderText: '请输入数量',
    success: async (r) => {
      if (!r.confirm) return
      const n = Math.trunc(Number(r.content))
      if (!n || n <= 0) return toast('请输入正整数')
      try {
        await userCoin(username.value, type, n)
        toastOk(plus ? `已增加 ${n}` : `已扣除 ${n}`)
        load()
      } catch (e) {}
    },
  })
}

/* ---------------- 会员 ---------------- */
function vipSheet() {
  uni.showActionSheet({
    itemList: ['增加 7 天', '增加 30 天', '增加 365 天', '减少 7 天', '清空会员'],
    success: async (r) => {
      try {
        if (r.tapIndex === 4) {
          if (!(await confirm('确定要清空该用户的会员时长吗？'))) return
          // 减少的天数远超剩余时长 → 后端把到期时间置空，等价于清空会员
          await userVip(username.value, 'reduce', 'd', 36500)
        } else {
          const days = [7, 30, 365][r.tapIndex] ?? 7
          const type = r.tapIndex === 3 ? 'reduce' : 'plus'
          await userVip(username.value, type, 'd', days)
        }
        toastOk('已处理')
        load()
      } catch (e) {}
    },
  })
}

/* ---------------- 封禁 ---------------- */
function banSheet() {
  const banned = u.value?.ban === 'true'
  uni.showActionSheet({
    itemList: banned ? ['解除封禁', '改为封禁 7 天', '改为封禁 30 天'] : ['封禁 1 天', '封禁 7 天', '封禁 30 天', '解除封禁'],
    success: async (r) => {
      let days = 0
      if (banned) days = r.tapIndex === 0 ? 0 : [0, 7, 30][r.tapIndex]
      else days = [1, 7, 30, 0][r.tapIndex]
      try {
        await userBan(username.value, days)
        toastOk(days > 0 ? `已封禁 ${days} 天` : '已解封')
        load()
      } catch (e) {}
    },
  })
}

/* ---------------- 删除 ---------------- */
async function removeUser() {
  if (!(await confirm(`删除后该用户的金币与订单记录会一起清空，不可恢复。\n确定删除「${u.value?.user}」吗？`, '危险操作'))) return
  try {
    await userDelete(username.value)
    toastOk('已删除')
    setTimeout(() => uni.navigateBack(), 500)
  } catch (e) {}
}

onLoad((q) => {
  username.value = decodeURIComponent(q?.user || '')
  if (!username.value) return alert('缺少用户参数')
  load()
})
</script>

<style scoped>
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
  align-items: center;
  justify-content: space-between;
  padding: 6rpx 0;
}

.k {
  font-size: 24rpx;
  color: #8a8d91;
}

.v {
  font-size: 25rpx;
  max-width: 60%;
  text-align: right;
}

.op {
  background: #fbfaf7;
  border: 1rpx solid #eeebe2;
  border-radius: 10rpx;
  padding: 20rpx;
}

.op-name {
  font-size: 28rpx;
  font-weight: 600;
  margin-bottom: 2rpx;
}
</style>
