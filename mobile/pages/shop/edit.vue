<template>
  <view class="page">
    <view class="card">
      <view class="card-hd">
        <view class="card-title">{{ isEdit ? '编辑商品' : '新建商品' }}</view>
        <view class="badge" :class="form.status === 'on_sale' ? 'badge-ok' : 'badge-warn'">
          {{ form.status === 'on_sale' ? '上架中' : '已下架' }}
        </view>
      </view>

      <view class="field">
        <view class="label">商品名称 / NAME</view>
        <input class="input" v-model.trim="form.name" placeholder="如：月度会员" placeholder-class="placeholder" />
      </view>

      <view class="label">类型 / TYPE</view>
      <view class="seg">
        <view class="seg-item" :class="{ on: form.type === 'text' }" @click="form.type = 'text'">普通文本</view>
        <view class="seg-item" :class="{ on: form.type === 'vip' }" @click="form.type = 'vip'">会员商品</view>
      </view>

      <view class="row gap">
        <view class="field grow">
          <view class="label">价格（金币）</view>
          <input class="input mono" v-model="form.coin" type="number" placeholder="0" placeholder-class="placeholder" />
        </view>
        <view class="field grow">
          <view class="label">库存</view>
          <input class="input mono" v-model="form.stock" type="number" placeholder="0" placeholder-class="placeholder" />
        </view>
      </view>

      <view class="row gap">
        <view class="field grow">
          <view class="label">会员折扣（0~1）</view>
          <input class="input mono" v-model="form.fracture" type="digit" placeholder="1 = 不打折" placeholder-class="placeholder" />
        </view>
        <view class="field grow">
          <view class="label">状态</view>
          <view class="seg" style="margin-bottom: 0">
            <view class="seg-item" :class="{ on: form.status === 'on_sale' }" @click="form.status = 'on_sale'">上架</view>
            <view class="seg-item" :class="{ on: form.status === 'off_sale' }" @click="form.status = 'off_sale'">下架</view>
          </view>
        </view>
      </view>

      <view class="field">
        <view class="label">
          交付内容 / DELIVER
          <text class="faint">{{ form.type === 'vip' ? '（会员商品填天数，如 30）' : '（用户购买后看到的卡密/内容）' }}</text>
        </view>
        <textarea
          class="textarea"
          v-model="form.deliver"
          :placeholder="form.type === 'vip' ? '30' : '一行一条，购买后随机发一条'"
          placeholder-class="placeholder"
        />
      </view>

      <view class="field">
        <view class="label">商品简介 / INTRO</view>
        <textarea class="textarea" v-model="form.introduce" placeholder="选填，展示在商品详情页" placeholder-class="placeholder" style="min-height: 150rpx" />
      </view>

      <view class="field">
        <view class="label">封面图 URL（选填）</view>
        <input class="input" v-model.trim="form.image" placeholder="https://…" placeholder-class="placeholder" />
      </view>

      <button class="btn btn-primary btn-block" @click="save">{{ isEdit ? '保存修改' : '发布商品' }}</button>
    </view>

    <view class="tiny faint" style="padding: 0 12rpx; line-height: 1.8">
      会员商品购买后会按「交付内容」里的天数给买家加会员；普通商品则从交付内容里随机取一条发给买家。
    </view>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { shopList, shopSave } from '@/utils/api.js'
import { toast, toastOk } from '@/utils/format.js'

const isEdit = ref(false)
const id = ref('')

const form = reactive({
  name: '',
  type: 'text',
  coin: '0',
  stock: '0',
  fracture: '1',
  deliver: '',
  introduce: '',
  image: '',
  status: 'on_sale',
})

async function loadItem() {
  if (!id.value) return
  try {
    const r = await shopList()
    const it = (r.list || []).find((x) => x.id === id.value)
    if (!it) return toast('商品不存在')
    Object.assign(form, {
      name: it.name,
      type: it.type === 'vip' ? 'vip' : 'text',
      coin: String(it.coin ?? 0),
      stock: String(it.stock ?? 0),
      fracture: String(it.fracture ?? 1),
      deliver: it.deliver || '',
      introduce: it.introduce || '',
      image: it.image || '',
      status: it.status === 'off_sale' ? 'off_sale' : 'on_sale',
    })
  } catch (e) {}
}

async function save() {
  if (!form.name) return toast('请输入商品名称')
  const coin = Math.max(0, Math.trunc(Number(form.coin) || 0))
  const stock = Math.trunc(Number(form.stock) || 0)
  let fracture = Number(form.fracture)
  if (!Number.isFinite(fracture)) fracture = 1
  fracture = Math.min(1, Math.max(0, fracture))

  const payload = {
    name: form.name,
    type: form.type,
    coin,
    stock,
    fracture,
    deliver: form.deliver,
    introduce: form.introduce,
    image: form.image,
    status: form.status,
  }
  if (id.value) payload.id = id.value

  try {
    await shopSave(payload)
    toastOk(id.value ? '已保存' : '发布成功')
    setTimeout(() => uni.navigateBack(), 500)
  } catch (e) {}
}

onLoad((q) => {
  id.value = q?.id ? decodeURIComponent(q.id) : ''
  isEdit.value = !!id.value
  uni.setNavigationBarTitle({ title: isEdit.value ? '编辑商品' : '新建商品' })
  loadItem()
})
</script>

<style scoped>
.row.gap {
  gap: 16rpx;
}
</style>
