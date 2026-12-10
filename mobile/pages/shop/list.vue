<template>
  <view class="page-wrap" :class="themeCls">
  <scroll-view class="page-scroll page-anim" :class="{ 'page-in': entered }" scroll-y :show-scrollbar="false">
    <view class="page rail-page">
    <view class="toolbar">
      <view class="grow">
        <view class="small strong"><text>{{ list.length }} 个商品</text></view>
        <view class="tiny faint"><text>只有「上架中」的商品会出现在 App 商城</text></view>
      </view>
      <button class="btn btn-primary btn-sm" style="width: 160rpx" @click="goEdit('')">+ 新建</button>
    </view>

    <view class="card card-flat">
      <view v-if="!list.length" class="empty"><text>{{ loading ? '加载中…' : '还没有商品，点右上角新建' }}</text></view>
      <view v-for="it in list" :key="it.id" class="li block">
        <view class="row between">
          <view class="grow">
            <view class="row" >
              <text class="li-title ellipsis" style="max-width: 55%">{{ it.name }}</text>
              <view class="badge" :class="it.type === 'vip' ? 'badge-accent' : ''"><text>{{ it.type === 'vip' ? '会员' : '文本' }}</text></view>
            </view>
            <view class="li-sub">
              <text class="mono price">{{ it.coin }} 金币</text>
              <text class="faint"> · 库存 {{ it.stock }} · 已售 {{ it.sold }}</text>
            </view>
          </view>
          <view class="badge" :class="it.status === 'on_sale' ? 'badge-ok' : 'badge-warn'"><text>
            {{ it.status === 'on_sale' ? '上架中' : '已下架' }}
          </text></view>
        </view>

        <view class="row" style="margin-top: 18rpx">
          <button class="btn btn-sm grow" @click="toggle(it)">{{ it.status === 'on_sale' ? '下架' : '上架' }}</button>
          <button class="btn btn-sm grow" @click="goEdit(it.id)">编辑</button>
          <button class="btn btn-sm btn-danger" style="width: 130rpx" @click="remove(it)">删除</button>
        </view>
      </view>
    </view>

    <view class="footer"><text>PULL DOWN TO REFRESH</text></view>
  
    <!-- 侧边悬浮导航 -->
    </view>
  </scroll-view>

  <!-- 底部导航（半透明悬浮） -->
  <NavRail current="/pages/shop/list" />
</view>
</template>

<script setup>
import { ref } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onShow, onPullDownRefresh, onReady } from '@dcloudio/uni-app'


/** 页面入场动画：onReady 后翻转状态触发 transition */
const entered = ref(false)
onReady(() => {
  setTimeout(() => {
    entered.value = true
  }, 30)
})
import { store, isLogin } from '@/utils/store.js'
import { shopList, shopSave, shopDelete } from '@/utils/api.js'
import { toastOk, confirm, toArr, toStr } from '@/utils/format.js'

const list = ref([])
const loading = ref(false)

function guard() {
  if (!isLogin()) {
    uni.reLaunch({ url: '/pages/login/login' })
    return false
  }
  if (store.appid == '') {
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
    list.value = toArr(r['list'])
  } catch (e) {
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

async function toggle( it) {
  const next = toStr(it['status']) === 'on_sale' ? 'off_sale' : 'on_sale'
  try {
    await shopSave({ id: it['id'], status: next })
    toastOk(next === 'on_sale' ? '已上架' : '已下架')
    load()
  } catch (e) {}
}

async function remove( it) {
  if (!(await confirm(`删除商品「${toStr(it['name'])}」？已产生的订单不会回滚。`, '删除确认'))) return
  try {
    await shopDelete(toStr(it['id']))
    toastOk('已删除')
    load()
  } catch (e) {}
}

function goEdit( id) {
  const s = toStr(id)
  uni.navigateTo({ url: '/pages/shop/edit' + (s != '' ? '?id=' + encodeURIComponent(s) : '') })
}

onShow(() => {
  load()
})
onPullDownRefresh(() => {
  load()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 18rpx;
}

.li.block {
  display: flex;
  flex-direction: column;
}

.price {
  color: #8a5a00;
  font-weight: 600;
}
</style>
