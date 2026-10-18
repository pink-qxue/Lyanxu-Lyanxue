<template>
  <view class="page" v-if="item">
    <view class="card">
      <view class="row between">
        <view class="title grow">{{ item.name }}</view>
        <view class="badge" :class="item.type === 'vip' ? 'badge-accent' : ''">{{ item.type === 'vip' ? '会员' : '兑换码' }}</view>
      </view>
      <view class="row" style="align-items: baseline; gap: 10rpx; margin-top: 20rpx">
        <text class="price mono">{{ paid }}</text>
        <text class="tiny faint">金币</text>
        <text v-if="isVip && Number(item.fracture) < 1" class="tiny faint" style="text-decoration: line-through">{{ item.coin }}</text>
        <view v-if="isVip && Number(item.fracture) < 1" class="badge badge-accent tiny" style="margin-left: 8rpx">
          会员 {{ Math.round(Number(item.fracture) * 100) / 10 }} 折
        </view>
      </view>
      <view class="divider"></view>
      <view class="kv">
        <view class="k">库存</view>
        <view class="v">{{ stockText }}</view>
        <view class="k">已售</view>
        <view class="v">{{ item.sold || 0 }}</view>
        <view class="k">交付方式</view>
        <view class="v">{{ item.type === 'vip' ? '开通会员 ' + item.tips + ' 天' : '兑换码 / 文本' }}</view>
        <view class="k">我的金币</view>
        <view class="v">{{ profile ? profile.coin : '未登录' }}</view>
      </view>
    </view>

    <view class="card">
      <view class="card-hd"><view class="card-title">商品介绍</view></view>
      <view class="intro">{{ item.introduce || '暂无介绍' }}</view>
    </view>

    <view class="bar">
      <button class="btn btn-primary btn-block" :class="{ 'btn-disabled': buying }" :disabled="buying" @click="buy">
        {{ buying ? '处理中…' : '立即兑换 · ' + paid + ' 金币' }}
      </button>
    </view>

    <!-- 结果 -->
    <view v-if="result" class="mask" @click.self="result = null">
      <view class="sheet">
        <view class="sheet-title">{{ result.type === 'vip' ? '会员已开通' : '兑换成功' }}</view>
        <view class="sheet-body">
          <block v-if="result.type === 'vip'">
            <view class="big-num mono" style="text-align: center">+{{ result.days }}</view>
            <view class="tiny faint" style="text-align: center; margin-top: 8rpx">天会员</view>
          </block>
          <block v-else>
            <view class="label">兑换内容</view>
            <view class="content mono">{{ result.content || '（无内容）' }}</view>
            <button class="btn btn-sm btn-block" style="margin-top: 16rpx" @click="copy(result.content)">复制内容</button>
          </block>
          <view class="divider"></view>
          <view class="row between tiny faint">
            <text>实付 {{ result.paid }} 金币</text>
            <text>余额 {{ result.coin }}</text>
          </view>
        </view>
        <button class="btn btn-primary btn-block" style="margin-top: 20rpx" @click="result = null">知道了</button>
      </view>
    </view>
  </view>

  <view class="page" v-else>
    <view class="card"><view class="empty">{{ err || '加载中…' }}</view></view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { request, requireLogin } from '@/utils/request.js'
import { store, saveProfile } from '@/utils/store.js'
import { confirm, copy, toastOk } from '@/utils/format.js'

const id = ref('')
const item = ref(null)
const err = ref('')
const buying = ref(false)
const result = ref(null)
const profile = computed(() => store.profile)
const isVip = computed(() => profile.value?.vip === 'true')

const stockText = computed(() => {
  if (!item.value) return '—'
  return Number(item.value.stock) < 0 ? '不限量' : String(item.value.stock)
})

const paid = computed(() => {
  if (!item.value) return 0
  const base = Number(item.value.coin) || 0
  if (base <= 0) return 0
  const d = isVip.value ? Number(item.value.fracture) || 1 : 1
  let p = Math.floor(base * d)
  if (p < 1) p = 1
  return p
})

async function load() {
  try {
    item.value = await request('/api/shop_api_details', { id: id.value }, { loading: true })
  } catch (e) {
    err.value = e?.msg || '商品不存在'
  }
}

async function buy() {
  if (!requireLogin()) return
  if (item.value && Number(item.value.stock) === 0) return uni.showToast({ title: '库存不足', icon: 'none' })
  const ok = await confirm(`确认花费 ${paid.value} 金币兑换「${item.value.name}」？`, '确认兑换')
  if (!ok) return

  buying.value = true
  try {
    const r = await request('/api/shop_api_buy', { id: id.value }, { loading: true, loadingText: '兑换中' })
    saveProfile({ coin: r.coin, vip: r.vip, viptime: r.viptime })
    result.value = r
    load()
  } catch (e) {
  } finally {
    buying.value = false
  }
}

function copyText(t) {
  copy(t)
}

onLoad((q) => {
  id.value = q?.id || ''
  if (!id.value) {
    err.value = '缺少商品 ID'
    return
  }
  load()
})
</script>

<style scoped>
.title {
  font-size: 34rpx;
  font-weight: 700;
}

.price {
  font-size: 54rpx;
  font-weight: 700;
  color: #d0450f;
}

.kv {
  display: flex;
  flex-wrap: wrap;
}

.kv .k {
  width: 180rpx;
  font-size: 25rpx;
  color: #8a8d91;
  padding: 10rpx 0;
}

.kv .v {
  flex: 1;
  font-size: 26rpx;
  padding: 10rpx 0;
}

.intro {
  font-size: 27rpx;
  line-height: 1.75;
  white-space: pre-wrap;
  color: #2b2d30;
}

.bar {
  position: sticky;
  bottom: 0;
  padding: 20rpx 0 30rpx;
}

.mask {
  position: fixed;
  inset: 0;
  background: rgba(20, 20, 20, 0.42);
  display: flex;
  align-items: flex-end;
  z-index: 99;
}

.sheet {
  width: 100%;
  background: #fff;
  border-radius: 18rpx 18rpx 0 0;
  padding: 34rpx 30rpx 50rpx;
}

.sheet-title {
  font-size: 32rpx;
  font-weight: 700;
  text-align: center;
  margin-bottom: 24rpx;
}

.content {
  background: #fbfaf7;
  border: 1rpx solid #e3e0d7;
  border-radius: 10rpx;
  padding: 20rpx;
  font-size: 26rpx;
  line-height: 1.7;
  word-break: break-all;
  max-height: 420rpx;
  overflow-y: auto;
}
</style>
