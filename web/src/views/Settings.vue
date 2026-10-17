<script setup>
import { ref, onMounted } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store, loadMe } from '../store.js'
import { toast } from '../toast.js'

const pwd = ref({ oldpass: '', newpass: '' })
const email = ref('')
const days = ref(30)
const orders = ref([])
const payResult = ref(null)

async function loadOrders() {
  const r = await post('/admin/api/pay_orders', {})
  if (r.code === '1') orders.value = r.list
}

async function changePass() {
  if (!pwd.value.oldpass || !pwd.value.newpass) return toast.error('原密码和新密码都要填')
  const r = await call('/admin/api/password', pwd.value)
  if (r.code === '1') pwd.value = { oldpass: '', newpass: '' }
}

async function changeEmail() {
  if (!email.value.trim()) return toast.error('邮箱不能为空')
  const r = await call('/admin/api/email', { email: email.value })
  if (r.code === '1') await loadMe()
}

async function recharge() {
  const r = await call('/admin/api/pay_create', { days: days.value })
  if (r.code === '1') {
    payResult.value = r
    loadOrders()
  }
}

async function mockPay() {
  const r = await call(`/admin/api/pay_mock?trade_no=${payResult.value.trade_no}`, {})
  if (r.code === '1') {
    payResult.value = null
    await loadMe()
    loadOrders()
  }
}

function replayIntro() {
  window.dispatchEvent(new CustomEvent('lyx:replay-intro'))
}

onMounted(() => {
  email.value = store.admin?.email || ''
  loadOrders()
})
</script>

<template>
  <div class="grid grid-2" style="align-items:start">
    <div>
      <div class="card">
        <div class="card-head"><h2>站长信息</h2><div class="spacer"></div>
          <span class="badge" :class="store.admin?.vip ? 'green' : 'gray'">
            {{ store.admin?.vip ? '会员至 ' + fmtTime(store.admin.viptime).slice(0, 10) : '未开通会员' }}
          </span>
        </div>
        <dl class="kv">
          <dt>账号</dt><dd class="mono">{{ store.admin?.username }}</dd>
          <dt>邮箱</dt><dd>{{ store.admin?.email || '未设置' }}</dd>
          <dt>注册时间</dt><dd>{{ fmtTime(store.admin?.created) }}</dd>
          <dt>应用数量</dt><dd>{{ store.apps.length }}</dd>
        </dl>
      </div>

      <div class="card">
        <div class="card-head"><h2>修改密码</h2></div>
        <div class="field"><label>原密码</label><input v-model="pwd.oldpass" type="password" /></div>
        <div class="field"><label>新密码</label><input v-model="pwd.newpass" type="password" placeholder="至少 6 位" /></div>
        <button class="btn primary" @click="changePass">保存新密码</button>
      </div>

      <div class="card">
        <div class="card-head"><h2>修改邮箱</h2></div>
        <div class="field"><label>新邮箱</label><input v-model.trim="email" /></div>
        <button class="btn" @click="changeEmail">保存邮箱</button>
      </div>
    </div>

    <div>
      <div class="card">
        <div class="card-head"><h2>会员充值</h2><div class="spacer"></div>
          <span class="card-sub">站长会员决定能否用商城等高级功能</span>
        </div>
        <div class="row">
          <div class="field grow"><label>开通天数</label><input v-model.number="days" type="number" min="1" /></div>
          <div class="field"><button class="btn primary" @click="recharge">创建订单</button></div>
        </div>

        <div v-if="payResult" class="card" style="margin-top:12px;background:#fafbff">
          <dl class="kv">
            <dt>订单号</dt><dd class="mono">{{ payResult.trade_no }}</dd>
            <dt>金额</dt><dd>¥{{ payResult.money }}</dd>
          </dl>
          <div class="row" style="margin-top:12px">
            <a v-if="!payResult.mock" :href="payResult.pay_url" target="_blank" class="btn primary">去支付</a>
            <button v-else class="btn primary" @click="mockPay">模拟支付成功</button>
            <button class="btn" @click="payResult = null">关闭</button>
          </div>
          <p v-if="payResult.mock" class="small muted" style="margin-bottom:0;margin-top:8px">
            当前未接入易支付（EPAY_ENABLE=false），这个按钮会直接走回调结算，方便联调。
          </p>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>充值记录</h2><div class="spacer"></div>
          <button class="btn sm" @click="loadOrders">刷新</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>订单号</th><th>金额</th><th>天数</th><th>状态</th><th>时间</th></tr></thead>
            <tbody>
              <tr v-for="o in orders" :key="o.id">
                <td class="mono small">{{ o.trade_no }}</td>
                <td>¥{{ o.money }}</td>
                <td>{{ o.amount }}</td>
                <td><span class="badge" :class="o.status === 'paid' ? 'green' : 'amber'">{{ o.status === 'paid' ? '已支付' : '待支付' }}</span></td>
                <td class="small muted nowrap">{{ fmtTime(o.time) }}</td>
              </tr>
              <tr v-if="!orders.length"><td colspan="5"><div class="empty">暂无记录</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>开场动画</h2></div>
        <div class="flex" style="justify-content:space-between">
          <span class="small muted">首次进入播放完整版（15 秒），之后每次进入为精简版（约 2.6 秒），均可随时跳过。</span>
          <button class="btn sm" @click="replayIntro">重看完整版</button>
        </div>
      </div>
    </div>
  </div>
</template>
