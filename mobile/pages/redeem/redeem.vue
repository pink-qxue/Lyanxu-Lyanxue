<template>
  <view class="page">
    <view class="card">
      <view class="card-hd">
        <view class="card-title">卡密兑换 / REDEEM</view>
        <view class="badge">金币 · 会员</view>
      </view>
      <view class="small muted" style="margin-bottom: 22rpx">
        输入站长发放的卡密，金币卡密直接到账，会员卡密自动延长会员时长。
      </view>

      <view class="field">
        <input
          class="input mono"
          v-model.trim="code"
          placeholder="XXXX-XXXX-XXXX"
          placeholder-class="placeholder"
          style="letter-spacing: 2rpx"
          @confirm="submit"
        />
      </view>

      <button class="btn btn-primary btn-block" :class="{ 'btn-disabled': loading }" :disabled="loading" @click="submit">
        {{ loading ? '兑换中…' : '立即兑换' }}
      </button>
    </view>

    <view class="card">
      <view class="card-hd"><view class="card-title">我的余额</view></view>
      <view class="row between">
        <view class="big-num mono">{{ profile ? profile.coin : 0 }}</view>
        <view class="badge" :class="profile && profile.vip === 'true' ? 'badge-accent' : ''">
          {{ profile && profile.vip === 'true' ? '会员 ' + vipDays + ' 天' : '普通用户' }}
        </view>
      </view>
    </view>

    <view class="card">
      <view class="card-hd"><view class="card-title">兑换记录说明</view></view>
      <view class="small muted" style="line-height: 1.8">
        · 每张卡密仅可使用一次，兑换成功后立即失效<br />
        · 卡密过期或已作废时无法兑换<br />
        · 兑换失败不会扣任何金币
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { request, requireLogin } from '@/utils/request.js'
import { store, saveProfile } from '@/utils/store.js'
import { alert, daysLeft } from '@/utils/format.js'
import { refreshProfile } from '@/utils/api.js'

const code = ref('')
const loading = ref(false)
const profile = computed(() => store.profile)
const vipDays = computed(() => daysLeft(profile.value?.viptime))

async function submit() {
  if (!requireLogin()) return
  if (!code.value) return uni.showToast({ title: '请输入卡密', icon: 'none' })

  loading.value = true
  try {
    const r = await request('/api/dense_api_use', { dense: code.value }, { loading: true, loadingText: '兑换中' })
    if (r.type === 'vip') {
      saveProfile({ vip: 'true', viptime: r.viptime })
      await alert(`会员已延长 ${r.days} 天。`, '兑换成功')
    } else {
      saveProfile({ coin: r.coin })
      await alert(`金币已到账，当前余额 ${r.coin}。`, '兑换成功')
    }
    code.value = ''
    await refreshProfile()
  } catch (e) {
  } finally {
    loading.value = false
  }
}

onShow(() => {
  refreshProfile()
})
</script>
