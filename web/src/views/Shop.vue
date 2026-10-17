<script setup>
import { ref, onMounted, computed } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store } from '../store.js'
import { toast } from '../toast.js'

const appid = computed(() => store.appid)
const tab = ref('items')
const items = ref([])
const orders = ref([])

const showModal = ref(false)
const editing = ref(null)
const form = ref({})

async function load() {
  if (!appid.value) return
  const r = await post('/admin/api/shop_obtain_list', { appid: appid.value })
  if (r.code === '1') items.value = r.list
  const o = await post('/admin/api/shop_order_list', { appid: appid.value })
  if (o.code === '1') orders.value = o.list
}

function openCreate() {
  editing.value = null
  form.value = { name: '', type: 'text', coin: 100, stock: 10, fracture: 1, deliver: '', introduce: '', status: 'on_sale' }
  showModal.value = true
}

function openEdit(r) {
  editing.value = r
  form.value = { ...r, type: r.type, deliver: r.deliver, introduce: r.introduce }
  showModal.value = true
}

async function save() {
  if (!form.value.name?.trim()) return toast.error('商品名称不能为空')
  if (!form.value.deliver?.toString().trim()) return toast.error(form.value.type === 'vip' ? '请填写会员天数' : '请填写交付内容')

  const path = editing.value ? '/admin/api/shop_api_modify' : '/admin/api/shop_api_establish'
  const body = { appid: appid.value, ...form.value }
  if (editing.value) body.id = editing.value.id
  const r = await call(path, body)
  if (r.code === '1') {
    showModal.value = false
    load()
  }
}

async function off(r) {
  const r2 = await call('/admin/api/shop_api_modify', {
    appid: appid.value,
    id: r.id,
    status: r.status === 'on_sale' ? 'off_sale' : 'on_sale',
  })
  if (r2.code === '1') load()
}

async function remove(r) {
  if (!confirm(`删除商品「${r.name}」？`)) return
  const r2 = await call('/admin/api/shop_api_delete', { appid: appid.value, id: r.id })
  if (r2.code === '1') load()
}

onMounted(load)
</script>

<template>
  <div v-if="!appid" class="card"><div class="empty">请先在「我的应用」创建应用</div></div>

  <template v-else>
    <div class="card">
      <div class="card-head">
        <div class="tabs" style="margin:0;border:none">
          <button :class="{ on: tab === 'items' }" @click="tab = 'items'">商品</button>
          <button :class="{ on: tab === 'orders' }" @click="tab = 'orders'">订单</button>
        </div>
        <div class="spacer"></div>
        <button v-if="tab === 'items'" class="btn primary" @click="openCreate">发布商品</button>
      </div>

      <div v-if="tab === 'items'" class="table-wrap">
        <table>
          <thead>
            <tr><th>名称</th><th>类型</th><th>价格</th><th>库存</th><th>已售</th><th>会员折扣</th><th>状态</th><th class="right">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in items" :key="r.id">
              <td>{{ r.name }}</td>
              <td>{{ r.type === 'vip' ? '会员（' + r.deliver + '天）' : '文本' }}</td>
              <td>{{ r.coin }} 金币</td>
              <td>{{ r.stock < 0 ? '不限' : r.stock }}</td>
              <td>{{ r.sold }}</td>
              <td>{{ r.fracture }}</td>
              <td>
                <span class="badge" :class="r.status === 'on_sale' ? 'green' : 'gray'">{{ r.status === 'on_sale' ? '在售' : '下架' }}</span>
              </td>
              <td class="right nowrap">
                <button class="btn ghost sm" @click="openEdit(r)">编辑</button>
                <button class="btn ghost sm" @click="off(r)">{{ r.status === 'on_sale' ? '下架' : '上架' }}</button>
                <button class="btn ghost sm" style="color:var(--red)" @click="remove(r)">删除</button>
              </td>
            </tr>
            <tr v-if="!items.length"><td colspan="8"><div class="empty">暂无商品</div></td></tr>
          </tbody>
        </table>
      </div>

      <div v-else class="table-wrap">
        <table>
          <thead><tr><th>时间</th><th>用户</th><th>商品</th><th>原价</th><th>实付</th><th>折扣</th><th>交付</th></tr></thead>
          <tbody>
            <tr v-for="o in orders" :key="o.id">
              <td class="small nowrap">{{ fmtTime(o.time) }}</td>
              <td class="mono">{{ o.user }}</td>
              <td>{{ o.name }}</td>
              <td>{{ o.list_price }}</td>
              <td>{{ o.paid }}</td>
              <td>{{ o.discount }}</td>
              <td class="small muted" style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ o.delivered }}</td>
            </tr>
            <tr v-if="!orders.length"><td colspan="7"><div class="empty">暂无订单</div></td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="showModal" class="modal-mask" @click.self="showModal = false">
      <div class="modal">
        <div class="modal-head">
          <span>{{ editing ? '编辑商品' : '发布商品' }}</span>
          <div class="spacer"></div>
          <button class="btn ghost sm" @click="showModal = false">✕</button>
        </div>
        <div class="modal-body">
          <div class="field"><label>商品名称</label><input v-model.trim="form.name" /></div>
          <div class="field"><label>类型</label>
            <select v-model="form.type">
              <option value="text">文本交付（解锁码 / 卡密内容）</option>
              <option value="vip">会员天数（购买后加会员）</option>
            </select>
          </div>
          <div class="row">
            <div class="field grow"><label>价格（金币）</label><input v-model.number="form.coin" type="number" min="0" /></div>
            <div class="field grow"><label>库存（-1 不限）</label><input v-model.number="form.stock" type="number" /></div>
            <div class="field grow"><label>会员折扣（0~1）</label><input v-model.number="form.fracture" type="number" step="0.05" min="0" max="1" /></div>
          </div>
          <div class="field">
            <label>{{ form.type === 'vip' ? '会员天数' : '交付内容' }}</label>
            <textarea v-model="form.deliver" :placeholder="form.type === 'vip' ? '如 7' : '用户购买后看到的内容'"></textarea>
          </div>
          <div class="field"><label>介绍</label><textarea v-model="form.introduce"></textarea></div>
          <div class="field"><label>图片地址（可选）</label><input v-model.trim="form.image" placeholder="https://…" /></div>
        </div>
        <div class="modal-foot">
          <button class="btn" @click="showModal = false">取消</button>
          <button class="btn primary" @click="save">保存</button>
        </div>
      </div>
    </div>
  </template>
</template>
