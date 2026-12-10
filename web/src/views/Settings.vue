<script setup>
import { ref, computed, onMounted } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store, loadMe } from '../store.js'
import { toast } from '../toast.js'

const pwd = ref({ oldpass: '', newpass: '' })
const email = ref('')
const qq = ref('')

/* QQ 头像：腾讯官方 qlogo 接口，按 QQ 号取 640 高清图 */
const qqAvatar = computed(() => `https://q1.qlogo.cn/g?b=qq&nk=${store.admin?.qq || ''}&s=640`)
const days = ref(30)
const orders = ref([])
const payResult = ref(null)
/* 澜枢通行证绑定：密码只在本次提交里用一次，不缓存 */
const pp = ref({ enabled: false, bound: false, base: '', username: '', password: '', localPass: '', busy: false })

async function loadPassport() {
  const r = await post('/admin/api/passport_status', {})
  if (r.code === '1') {
    pp.value.enabled = r.enabled === 'true'
    pp.value.bound = r.bound === 'true'
    pp.value.base = r.base || ''
  }
}

async function bindPassport() {
  if (!pp.value.username || !pp.value.password) return toast.error('通行证账号和密码都要填')
  pp.value.busy = true
  try {
    const r = await call('/admin/api/passport_bind', { username: pp.value.username, password: pp.value.password })
    if (r.code === '1') {
      pp.value.username = ''
      pp.value.password = ''
      await loadMe()
      await loadPassport()
    }
  } finally {
    pp.value.busy = false
  }
}

async function unbindPassport() {
  if (!pp.value.localPass) return toast.error('请输入本站账号密码，确认之后还能用密码登录')
  pp.value.busy = true
  try {
    const r = await call('/admin/api/passport_unbind', { password: pp.value.localPass })
    if (r.code === '1') {
      pp.value.localPass = ''
      await loadMe()
      await loadPassport()
    }
  } finally {
    pp.value.busy = false
  }
}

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

/* 绑定 / 修改 QQ：清空保存即解绑；绑好后头像位显示 QQ 头像（qlogo 官方接口） */
async function changeQq() {
  const v = qq.value.trim()
  if (v && !/^\d{5,15}$/.test(v)) return toast.error('QQ号只能是 5~15 位数字')
  const r = await call('/admin/api/qq', { qq: v })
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
  qq.value = store.admin?.qq || ''
  loadOrders()
  loadPassport()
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

        <div class="me-head">
          <img v-if="store.admin?.qq" class="me-avatar" :src="qqAvatar" alt="QQ头像" />
          <span v-else class="me-avatar me-avatar-txt">{{ (store.admin?.username || '?').slice(0, 1).toUpperCase() }}</span>
          <div>
            <div style="font-weight:700">{{ store.admin?.username }}</div>
            <div class="small muted">{{ store.admin?.email || '未设置邮箱' }}<span v-if="store.admin?.qq"> · QQ {{ store.admin.qq }}</span></div>
          </div>
        </div>

        <dl class="kv">
          <dt>账号</dt><dd class="mono">{{ store.admin?.username }}</dd>
          <dt>QQ</dt><dd>{{ store.admin?.qq || '未绑定' }}</dd>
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

      <div class="card">
        <div class="card-head"><h2>绑定QQ</h2><div class="spacer"></div>
          <span class="badge" :class="store.admin?.qq ? 'green' : 'gray'">{{ store.admin?.qq ? '已绑定' : '未绑定' }}</span>
        </div>
        <p class="small muted" style="margin:0 0 10px">
          绑定后网页端与移动端的头像位置会显示你的 QQ 头像。清空后保存即解绑。
        </p>
        <div class="field"><label>QQ 号</label><input v-model.trim="qq" placeholder="5~15 位数字，清空保存即解绑" /></div>
        <button class="btn" @click="changeQq">{{ store.admin?.qq ? '更新QQ' : '绑定QQ' }}</button>
      </div>

      <div class="card">
        <div class="card-head"><h2>澜枢通行证</h2><div class="spacer"></div>
          <span class="badge" :class="pp.bound ? 'green' : 'gray'">{{ pp.bound ? '已绑定' : '未绑定' }}</span>
        </div>

        <p class="small muted" style="margin:0 0 10px">
          绑定后用澜枢统一账号也能登录本站（涟雪云 / 传枢阁同一套账号）。本站仍然保留账号密码登录，两条路都能走。
        </p>

        <template v-if="pp.bound">
          <p class="small muted" style="margin:0 0 10px">
            解绑前请输入本站账号密码——确认你之后还能用密码进来，避免把自己锁在门外。
          </p>
          <div class="field"><label>本站账号密码</label><input v-model="pp.localPass" type="password" placeholder="当前站长的登录密码" /></div>
          <button class="btn" :disabled="pp.busy" @click="unbindPassport">解绑通行证</button>
        </template>

        <template v-else-if="pp.enabled">
          <div class="field"><label>通行证账号</label><input v-model.trim="pp.username" placeholder="在澜枢注册的用户名" /></div>
          <div class="field"><label>通行证密码</label><input v-model="pp.password" type="password" placeholder="只用于本次绑定，不保存" /></div>
          <button class="btn primary" :disabled="pp.busy" @click="bindPassport">{{ pp.busy ? '绑定中…' : '绑定通行证' }}</button>
        </template>

        <p v-else class="small muted" style="margin:0">
          本站未开启通行证登录（<span class="mono">PASSPORT_BASE</span> 为空）。
        </p>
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

        <div v-if="payResult" class="card" style="margin-top:12px;background:var(--paper-2)">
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

<style scoped>
/* 站长信息卡头部：头像 + 用户名 */
.me-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 12px;
}

.me-avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.me-avatar-txt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #182042;
  color: #2bd9a6;
  font-weight: 700;
  font-size: 22px;
}
</style>
