<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page">    <view class="card">
      <view class="card-hd">
        <view class="card-title"><text>{{ isEdit ? '编辑商品' : '新建商品' }}</text></view>
        <view class="badge" :class="form.status === 'on_sale' ? 'badge-ok' : 'badge-warn'"><text>
          {{ form.status === 'on_sale' ? '上架中' : '已下架' }}
        </text></view>
      </view>

      <view class="field">
        <view class="label"><text>商品名称 / NAME</text></view>
        <input class="input" v-model="form.name" placeholder="如：月度会员" placeholder-class="placeholder" />
      </view>

      <view class="label"><text>类型 / TYPE</text></view>
      <view class="seg">
        <view class="seg-item" :class="{ on: form.type === 'text' }" @click="form.type = 'text'" hover-class="hov"><text>普通文本</text></view>
        <view class="seg-item" :class="{ on: form.type === 'vip' }" @click="form.type = 'vip'" hover-class="hov"><text>会员商品</text></view>
      </view>

      <view class="row gap">
        <view class="field grow">
          <view class="label"><text>价格（金币）</text></view>
          <input class="input mono" v-model="form.coin" type="number" placeholder="0" placeholder-class="placeholder" />
        </view>
        <view class="field grow">
          <view class="label"><text>库存</text></view>
          <input class="input mono" v-model="form.stock" type="number" placeholder="0" placeholder-class="placeholder" />
        </view>
      </view>

      <view class="row gap">
        <view class="field grow">
          <view class="label"><text>会员折扣（0~1）</text></view>
          <input
            class="input mono"
            v-model="form.fracture"
            type="digit"
            placeholder="1 = 不打折"
            placeholder-class="placeholder"
            @input="onFracture"
          />
        </view>
        <view class="field grow">
          <view class="label"><text>状态</text></view>
          <view class="seg" style="margin-bottom: 0">
            <view class="seg-item" :class="{ on: form.status === 'on_sale' }" @click="form.status = 'on_sale'" hover-class="hov"><text>上架</text></view>
            <view class="seg-item" :class="{ on: form.status === 'off_sale' }" @click="form.status = 'off_sale'" hover-class="hov"><text>下架</text></view>
          </view>
        </view>
      </view>

      <view class="field">
        <view class="label"><text>
          交付内容 / DELIVER
          </text><text class="faint">{{ form.type === 'vip' ? '（会员商品填天数，如 30）' : '（用户购买后看到的卡密/内容）' }}</text>
        </view>
        <textarea
          class="textarea"
          v-model="form.deliver"
          :placeholder="form.type === 'vip' ? '30' : '一行一条，购买后随机发一条'"
          placeholder-class="placeholder"
        />
      </view>

      <view class="field">
        <view class="label"><text>商品简介 / INTRO</text></view>
        <textarea class="textarea" v-model="form.introduce" placeholder="选填，展示在商品详情页" placeholder-class="placeholder" style="min-height: 150rpx" />
      </view>

      <view class="field">
        <view class="label"><text>封面图 URL（选填）</text></view>
        <input class="input" v-model="form.image" placeholder="https://…" placeholder-class="placeholder" />
      </view>

      <button class="btn btn-primary btn-block" @click="save">{{ isEdit ? '保存修改' : '发布商品' }}</button>
    </view>

    <view class="tiny faint" style="padding: 0 12rpx; line-height: 1.8"><text>
      会员商品购买后会按「交付内容」里的天数给买家加会员；普通商品则从交付内容里随机取一条发给买家。
    </text></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onLoad } from '@dcloudio/uni-app'
import { shopDetails, shopSave } from '@/utils/api.js'
import { toast, toastOk, toNum, toStr, toObj, orText } from '@/utils/format.js'

const isEdit = ref(false)
const id = ref('')
const ready = ref(false)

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

/** 小数用字符串存，避免 type="digit" 在部分小程序端被拦成整数 */
function pickDecimal(s) {
  let out = ''
  let dot = false
  for (let i = 0; i < s.length; i++) {
    const c = s.charAt(i)
    if ('0123456789'.indexOf(c) >= 0) {
      out += c
    } else if (c == '.' && !dot) {
      dot = true
      out += c
    }
  }
  return out
}

function onFracture(e) {
  form.fracture = pickDecimal(e.detail.value)
}

/* R15：onLoad 回调体结尾不能是 async 调用表达式 */
function loadItem() {
  loadItemAsync()
}

async function loadItemAsync() {
  if (id.value == '') {
    ready.value = true
    return
  }
  try {
    const r = await shopDetails(id.value)
    if (r['item'] == null) return toast('商品不存在')
    const it = toObj(r['item'])
    form.name = orText(it['name'], '')
    form.type = toStr(it['type']) == 'vip' ? 'vip' : 'text'
    form.coin = toNum(it['coin']).toString()
    form.stock = toNum(it['stock']).toString()
    form.fracture = it['fracture'] == null ? '1' : toNum(it['fracture']).toString()
    form.deliver = toStr(it['deliver'])
    form.introduce = toStr(it['introduce'])
    form.image = toStr(it['image'])
    form.status = toStr(it['status']) == 'off_sale' ? 'off_sale' : 'on_sale'
  } catch (e) {
  } finally {
    ready.value = true
  }
}

/* R15：@click 事件处理器必须返回 void */
function save() {
  saveAsync()
}

async function saveAsync() {
  if (form.name == '') return toast('请输入商品名称')
  if (!ready.value) return toast('还在读取商品信息，请稍候')
  const coin = Math.max(0, Math.trunc(toNum(form.coin)))
  const stock = Math.trunc(toNum(form.stock))
  let fracture = toNum(form.fracture)
  if (form.fracture.trim() == '') fracture = 1
  fracture = Math.min(1, Math.max(0, fracture))

  const payload = {
    name: form.name,
    type: form.type,
    coin: coin,
    stock: stock,
    fracture: fracture,
    deliver: form.deliver,
    introduce: form.introduce,
    image: form.image,
    status: form.status,
  }
  if (id.value != '') payload['id'] = id.value

  try {
    await shopSave(payload)
    toastOk(id.value != '' ? '已保存' : '发布成功')
    setTimeout(() => uni.navigateBack(), 500)
  } catch (e) {}
}

onLoad((q) => {
  const o = q
  id.value = orText(decodeURIComponent(toStr(o['id'])), '')
  isEdit.value = id.value != ''
  uni.setNavigationBarTitle({ title: isEdit.value ? '编辑商品' : '新建商品' })
  loadItem()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>
