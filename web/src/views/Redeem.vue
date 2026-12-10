<script setup>
import { ref, onMounted, computed } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store } from '../store.js'
import { toast } from '../toast.js'

const appid = computed(() => store.appid)
const list = ref([])
const stats = ref({})
const total = ref(0)
const page = ref(1)
const filter = ref({ type: '', status: '' })

const genForm = ref({ type: 'coin', amount: 100, count: 10, expires_days: 0, note: '' })
const generated = ref([])

/* 平台卡密兑换会员 */
const vipCode = ref('')
const vipBusy = ref(false)
const vipInfo = ref({ vip: false, viptime: 0, list: [] })

async function loadVip() {
  const r = await post('/admin/api/vip_cards', {})
  if (r.code === '1') {
    vipInfo.value = { vip: r.vip === 'true', viptime: r.viptime || 0, list: r.list || [] }
    if (store.admin) {
      store.admin.vip = r.vip
      store.admin.viptime = r.viptime || 0
    }
  }
}

async function redeemVip() {
  if (!vipCode.value) return toast.error('请输入卡密')
  vipBusy.value = true
  try {
    const r = await call('/admin/api/vip_redeem', { code: vipCode.value })
    if (r.code === '1') {
      vipCode.value = ''
      await loadVip()
    }
  } finally {
    vipBusy.value = false
  }
}

async function load() {
  if (!appid.value) return
  const r = await post('/admin/api/dense_obtain_list', {
    appid: appid.value,
    page: page.value,
    limit: 100,
    type: filter.value.type,
    status: filter.value.status,
  })
  if (r.code === '1') {
    list.value = r.list
    stats.value = r.stats
    total.value = r.total
  }
}

async function generate() {
  const r = await call('/admin/api/dense_api_establish', { appid: appid.value, ...genForm.value })
  if (r.code === '1') {
    generated.value = r.list
    load()
  }
}

async function revoke(row) {
  if (!confirm(`作废卡密 ${row.code}？`)) return
  const r = await call('/admin/api/dense_api_delete', { appid: appid.value, id: row.id })
  if (r.code === '1') load()
}

function copy(text) {
  navigator.clipboard?.writeText(text).then(
    () => toast.success('已复制'),
    () => toast.error('复制失败'),
  )
}

const statusBadge = (s) => ({ unused: 'green', used: 'gray', revoked: 'red', expired: 'amber' }[s] || 'gray')
const statusText = (s) => ({ unused: '未使用', used: '已使用', revoked: '已作废', expired: '已过期' }[s] || s)

onMounted(() => {
  loadVip()
  load()
})
</script>

<template>
  <!-- 兑换会员：平台发放的卡密，加到本账号，与是否已建应用无关 -->
  <div class="card" style="margin-bottom:16px">
    <div class="card-head">
      <h2>兑换会员</h2>
      <div class="spacer"></div>
      <span class="card-sub">输入平台发放的卡密，会员时长直接加到这个账号</span>
    </div>
    <div class="row">
      <div class="field grow">
        <label>卡密</label>
        <input v-model.trim="vipCode" placeholder="XXXX-XXXX-XXXX" @keyup.enter="redeemVip" />
      </div>
      <div class="field">
        <button class="btn primary" :disabled="vipBusy" @click="redeemVip">{{ vipBusy ? '兑换中…' : '兑换' }}</button>
      </div>
    </div>

    <div class="flex" style="align-items:center;gap:8px;margin-top:12px">
      <span class="small muted">当前会员</span>
      <span v-if="vipInfo.viptime" class="badge green">{{ fmtTime(vipInfo.viptime) }} 到期</span>
      <span v-else class="badge gray">未开通</span>
    </div>

    <div v-if="vipInfo.list.length" style="margin-top:14px">
      <div class="small muted" style="margin-bottom:6px">最近兑换</div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>卡密</th><th>天数</th><th>兑换时间</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in vipInfo.list" :key="r.id">
              <td class="mono">{{ r.code }}</td>
              <td>+{{ r.days }} 天</td>
              <td class="small nowrap">{{ r.used_at ? fmtTime(r.used_at) : '-' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div v-if="!appid" class="card"><div class="empty">请先在「我的应用」创建应用</div></div>

  <template v-else>
    <div class="grid grid-3" style="margin-bottom:16px">
      <div class="stat"><div class="label">卡密总数</div><div class="value">{{ stats.total ?? 0 }}</div></div>
      <div class="stat"><div class="label">未使用</div><div class="value">{{ stats.unused ?? 0 }}</div></div>
      <div class="stat"><div class="label">已使用</div><div class="value">{{ stats.used ?? 0 }}</div></div>
    </div>

    <div class="card">
      <div class="card-head"><h2>批量生成</h2><div class="spacer"></div><span class="card-sub">字符集去掉 0O1IL，4 位一组</span></div>
      <div class="row">
        <div class="field" style="width:130px"><label>类型</label>
          <select v-model="genForm.type">
            <option value="coin">金币</option><option value="vip">会员天数</option>
          </select>
        </div>
        <div class="field" style="width:130px"><label>{{ genForm.type === 'vip' ? '天数' : '面值金币' }}</label>
          <input v-model.number="genForm.amount" type="number" min="1" />
        </div>
        <div class="field" style="width:110px"><label>数量</label><input v-model.number="genForm.count" type="number" min="1" max="500" /></div>
        <div class="field" style="width:140px"><label>有效期（天）</label><input v-model.number="genForm.expires_days" type="number" min="0" /></div>
        <div class="field grow"><label>备注</label><input v-model.trim="genForm.note" placeholder="可选" /></div>
        <div class="field"><button class="btn primary" @click="generate">生成</button></div>
      </div>

      <div v-if="generated.length" style="margin-top:12px">
        <div class="flex" style="justify-content:space-between">
          <span class="small muted">刚生成 {{ generated.length }} 张，点击复制全部</span>
          <button class="btn sm" @click="copy(generated.join('\n'))">复制全部</button>
        </div>
        <div class="code-block" style="margin-top:8px">{{ generated.join('\n') }}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <h2>卡密列表</h2>
        <div class="spacer"></div>
        <select v-model="filter.type" style="width:120px" @change="page = 1; load()">
          <option value="">全部类型</option><option value="coin">金币</option><option value="vip">会员</option>
        </select>
        <select v-model="filter.status" style="width:130px" @change="page = 1; load()">
          <option value="">全部状态</option><option value="unused">未使用</option><option value="used">已使用</option>
          <option value="revoked">已作废</option><option value="expired">已过期</option>
        </select>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>卡密</th><th>类型</th><th>面值</th><th>状态</th><th>批次</th><th>使用时间</th><th>过期</th><th class="right">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in list" :key="r.id">
              <td class="mono">{{ r.code }}</td>
              <td>{{ r.kind === 'vip' ? '会员天数' : '金币' }}</td>
              <td>{{ r.amount }}</td>
              <td><span class="badge" :class="statusBadge(r.status)">{{ statusText(r.status) }}</span></td>
              <td class="small muted">{{ r.batch || '-' }}</td>
              <td class="small nowrap">{{ r.used_at ? fmtTime(r.used_at) : '-' }}</td>
              <td class="small nowrap">{{ r.expires ? fmtTime(r.expires) : '永久' }}</td>
              <td class="right nowrap">
                <button class="btn ghost sm" @click="copy(r.code)">复制</button>
                <button v-if="r.status === 'unused'" class="btn ghost sm" style="color:var(--red)" @click="revoke(r)">作废</button>
              </td>
            </tr>
            <tr v-if="!list.length"><td colspan="8"><div class="empty">暂无卡密</div></td></tr>
          </tbody>
        </table>
      </div>
      <div class="row" style="margin-top:12px;justify-content:flex-end">
        <span class="small muted">共 {{ total }} 条</span>
        <button class="btn sm" :disabled="page <= 1" @click="page--; load()">上一页</button>
        <button class="btn sm" :disabled="list.length < 100" @click="page++; load()">下一页</button>
      </div>
    </div>
  </template>
</template>
