<template>
  <view class="page">
    <!-- 未登录 -->
    <view v-if="!profile" class="card" style="padding: 44rpx 28rpx">
      <view class="empty" style="padding: 30rpx 0">登录后查看个人信息</view>
      <view class="row" style="gap: 16rpx">
        <button class="btn btn-primary grow" @click="go('/pages/login/login')">立即登录</button>
        <button class="btn grow" @click="go('/pages/register/register')">注册</button>
      </view>
    </view>

    <template v-else>
      <!-- 名片 -->
      <view class="card">
        <view class="row" style="gap: 24rpx">
          <view class="avatar mono">{{ initial }}</view>
          <view class="grow">
            <view class="row" style="gap: 12rpx">
              <text class="uname">{{ profile.name || profile.username }}</text>
              <view class="badge" :class="profile.vip === 'true' ? 'badge-accent' : ''">
                {{ profile.vip === 'true' ? 'VIP' : '标准' }}
              </view>
            </view>
            <view class="tiny faint mono" style="margin-top: 6rpx">@{{ profile.username }}</view>
            <view v-if="profile.autograph" class="tiny muted" style="margin-top: 8rpx">{{ profile.autograph }}</view>
          </view>
        </view>

        <view class="divider"></view>

        <view class="row between">
          <view class="stat">
            <view class="stat-num mono">{{ profile.coin || 0 }}</view>
            <view class="tiny faint">金币</view>
          </view>
          <view class="stat">
            <view class="stat-num mono">{{ vipDays }}</view>
            <view class="tiny faint">会员天数</view>
          </view>
          <view class="stat">
            <view class="stat-num mono">{{ joinDate }}</view>
            <view class="tiny faint">注册日期</view>
          </view>
        </view>
      </view>

      <!-- 菜单 -->
      <view class="card list">
        <view class="cell" @click="go('/pages/mine/edit')">
          <text class="cell-name">编辑资料</text>
          <text class="cell-arrow">›</text>
        </view>
        <view class="cell" @click="go('/pages/redeem/redeem')">
          <text class="cell-name">卡密兑换</text>
          <text class="cell-arrow">›</text>
        </view>
        <view class="cell" @click="go('/pages/feedback/feedback')">
          <text class="cell-name">意见反馈</text>
          <text class="cell-arrow">›</text>
        </view>
        <view class="cell" @click="copyAddr">
          <text class="cell-name">服务器地址</text>
          <text class="tiny faint mono">{{ baseUrl }}</text>
        </view>
        <view class="cell" @click="showAbout">
          <text class="cell-name">关于</text>
          <text class="cell-arrow">›</text>
        </view>
      </view>

      <button class="btn btn-block" style="color: #c62f2f; border-color: #f0d5d5" @click="logout">退出登录</button>
    </template>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { APP } from '@/config.js'
import { store, clearProfile } from '@/utils/store.js'
import { refreshProfile } from '@/utils/api.js'
import { daysLeft, day, copy, alert, confirm } from '@/utils/format.js'

const profile = computed(() => store.profile)
const baseUrl = APP.baseUrl
const initial = computed(() => (profile.value?.name || profile.value?.username || 'L').slice(0, 1).toUpperCase())
const vipDays = computed(() => daysLeft(profile.value?.viptime))
const joinDate = computed(() => (profile.value?.join ? day(profile.value.join) : '—'))

function go(url) {
  uni.navigateTo({ url })
}

function copyAddr() {
  copy(APP.baseUrl)
}

function showAbout() {
  alert(
    `澜枢 · 涟雪云 移动端 v1.0.0\n\n应用 ID：${APP.appid}\n服务地址：${APP.baseUrl}\n\n接口由 Node.js 后端统一提供。`,
    '关于',
  )
}

async function logout() {
  const ok = await confirm('确定退出当前账号？', '退出登录')
  if (!ok) return
  clearProfile()
  uni.switchTab({ url: '/pages/index/index' })
}

onShow(() => {
  refreshProfile()
})
</script>

<style scoped>
.avatar {
  width: 108rpx;
  height: 108rpx;
  border-radius: 10rpx;
  background: #fff2ea;
  border: 1rpx solid #ffd8c7;
  color: #d0450f;
  font-size: 46rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.uname {
  font-size: 34rpx;
  font-weight: 700;
}

.stat {
  flex: 1;
  text-align: center;
}

.stat-num {
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.3;
}

.list {
  padding: 0 24rpx;
}

.cell {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 100rpx;
  border-bottom: 1rpx solid #f0ede4;
}

.cell:last-child {
  border-bottom: none;
}

.cell-name {
  font-size: 28rpx;
}

.cell-arrow {
  color: #c8c9cb;
  font-size: 34rpx;
  line-height: 1;
}
</style>
