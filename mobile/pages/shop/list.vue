<template>
  <view class="page">
    <view class="toolbar">
      <view class="grow">
        <view class="small strong">{{ list.length }} 个商品</view>
        <view class="tiny faint">只有「上架中」的商品会出现在 App 商城</view>
      </view>
      <button class="btn btn-primary btn-sm" style="width: 160rpx" @click="goEdit('')">+ 新建</button>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty">{{ loading ? '加载中…' : '还没有商品，点右上角新建' }}</view>
      <view v-for="it in list" :key="it.id" class="li block">
        <view class="row between">
          <view class="grow">
            <view class="row" style="gap: 10rpx">
              <text class="li-title ellipsis" style="max-width: 55%">{{ it.name }}</text>
              <view class="badge" :class="it.type === 'vip' ? 'badge-accent' : ''">{{ it.type === 'vip' ? '会员' : '文本' }}</view>
            </view>
            <view class="li-sub">
              <text class="mono">{{ it.coin }} 金币</text>
              <text class="faint"> · 库存 {{ it.stock }} · 已售 {{ it.sold }}</text>
            </view>
          </view>
          <view class="badge" :class="it.status === 'on_sale' ? 'badge-ok' : 'badge-warn'">
            {{ it.status === 'on_sale' ? '上架中' : '已下架' }}
          </view>
        </view>

        <view class="row" style="gap: 12rpx; margin-top: 18rpx">
          <button class="btn btn-sm grow" @click="toggle(it)">{{ it.status === 'on_sale' ? '下架' : '上架' }}</button>
          <button class="btn btn-sm grow" @click="goEdit(it.id)">编辑</button>
          <button class="btn btn-sm btn-danger" style="width: 130rpx" @click="remove(it)">删除</button>
        </view>
      </view>
    </view>

    <view class="footer">PULL DOWN TO REFRESH</view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { store, isLogin } from '@/utils/store.js'
import { shopList, shopSave, shopDelete } from '@/utils/api.js'
import { toastOk, confirm } from '@/utils/format.js'

const list = ref([])
const loading = ref(false)

function guard() {
  if (!isLogin()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return false
  }
  if (!store.appid) {
    uni.showModal({ title: '还没有应用', content: '请先在「我的」里创建应用', showCancel: false })
    return false
  }
  return true
}

async function load() {
  if (!guard()) return
  loading.value = true
  try {
    const r = await shopList()
    list.value = r.list || []
  } catch (e) {
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

async function toggle(it) {
  const next = it.status === 'on_sale' ? 'off_sale' : 'on_sale'
  try {
    await shopSave({ id: it.id, status: next })
    toastOk(next === 'on_sale' ? '已上架' : '已下架')
    load()
  } catch (e) {}
}

async function remove(it) {
  if (!(await confirm(`删除商品「${it.name}」？已产生的订单不会回滚。`, '删除确认'))) return
  try {
    await shopDelete(it.id)
    toastOk('已删除')
    load()
  } catch (e) {}
}

function goEdit(id) {
  uni.navigateTo({ url: '/pages/shop/edit' + (id ? '?id=' + encodeURIComponent(id) : '') })
}

onShow(load)
onPullDownRefresh(load)
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 18rpx;
  gap: 16rpx;
}

.li.block {
  display: block;
}
</style>
