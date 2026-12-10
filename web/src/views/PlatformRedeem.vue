<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { toast } from '../toast.js'

/**
 * 卡密（全平台）
 *
 * 两种卡密：
 *   应用卡密   —— 发给某个应用的终端用户（金币 / 会员天数），站长自己在后台也能发
 *   平台卡密   —— 发给站长，只有「会员天数」，站长在自己的「卡密」页兑换
 *
 * 站长只管自己应用下的卡密；平台管理员在这里跨应用看、发、作废、删除。
 */

const apps = ref([])
const list = ref([])
const total = ref(0)
const stats = ref({ total: 0, unused: 0, used: 0, revoked: 0 })
const loading = ref(false)
const q = reactive({ scope: '', appid: '', status: '', kind: '', keyword: '', page: 1, size: 20 })
const pages = computed(() => Math.max(1, Math.ceil(total.value / q.size)))

const gen = ref({ scope: 'app', appid: '', kind: 'coin', amount: 100, count: 10, expires_days: 0, note: '' })
const generated = ref([])

async function loadApps() {
  const r = await post('/platform/api/app_list', { page: 1, size: 200 })
  if (r.code === '1') {
    apps.value = r.list
    if (!gen.value.appid && r.list[0]) gen.value.appid = r.list[0].appid
  }
}

async function load() {
  loading.value = true
  const r = await post('/platform/api/redeem_list', { ...q })
  loading.value = false
  if (r.code === '1') {
    list.value = r.list
    total.value = r.total
    stats.value = r.stats
  } else toast.error(r.msg)
}

function search() {
  q.page = 1
  load()
}

function pickApp() {
  q.page = 1
  load()
}

async function generate() {
  const isPlatform = gen.value.scope === 'platform'
  if (!isPlatform && !gen.value.appid) return toast.error('请先选择应用')
  const body = { ...gen.value }
  if (isPlatform) body.kind = 'vip'
  const r = await call('/platform/api/redeem_create', body)
  if (r.code === '1') {
    generated.value = r.list
    toast.success(r.msg)
    load()
  }
}

async function revoke(row) {
  if (!confirm(`作废卡密 ${row.code}？`)) return
  const r = await call('/platform/api/redeem_revoke', { id: row.id })
  if (r.code === '1') load()
}

async function remove(row) {
  if (!confirm(`删除卡密 ${row.code}？删除后不可恢复。`)) return
  const r = await call('/platform/api/redeem_delete', { id: row.id })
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
  loadApps()
  load()
})
</script>

<template>
  <div class="grid grid-4" style="margin-bottom: 16px">
    <div class="stat"><div class="label">卡密总数</div><div class="value">{{ stats.total ?? 0 }}</div></div>
    <div class="stat"><div class="label">未使用</div><div class="value">{{ stats.unused ?? 0 }}</div></div>
    <div class="stat"><div class="label">已使用</div><div class="value">{{ stats.used ?? 0 }}</div></div>
    <div class="stat"><div class="label">已作废</div><div class="value">{{ stats.revoked ?? 0 }}</div></div>
  </div>

  <div class="card">
    <div class="card-head">
      <h2>批量生成</h2>
      <div class="spacer"></div>
      <span class="card-sub">应用卡密给终端用户，平台卡密给站长兑会员</span>
    </div>
    <div class="row">
      <div class="field" style="width: 200px">
        <label>发放对象</label>
        <select v-model="gen.scope">
          <option value="app">应用卡密（终端用户）</option>
          <option value="platform">平台卡密（站长会员）</option>
        </select>
      </div>
      <div v-if="gen.scope === 'app'" class="field" style="width: 220px">
        <label>所属应用</label>
        <select v-model="gen.appid">
          <option value="">选择应用</option>
          <option v-for="a in apps" :key="a.id" :value="a.appid">{{ a.name }}（{{ a.appid }}）</option>
        </select>
      </div>
      <div v-if="gen.scope === 'app'" class="field" style="width: 130px">
        <label>类型</label>
        <select v-model="gen.kind">
          <option value="coin">金币</option>
          <option value="vip">会员天数</option>
        </select>
      </div>
      <div class="field" style="width: 130px">
        <label>{{ gen.scope === 'platform' || gen.kind === 'vip' ? '会员天数' : '面值金币' }}</label>
        <input v-model.number="gen.amount" type="number" min="1" />
      </div>
      <div class="field" style="width: 110px">
        <label>数量</label>
        <input v-model.number="gen.count" type="number" min="1" max="500" />
      </div>
      <div class="field" style="width: 140px">
        <label>有效期（天）</label>
        <input v-model.number="gen.expires_days" type="number" min="0" />
      </div>
      <div class="field grow"><label>备注</label><input v-model.trim="gen.note" placeholder="可选" /></div>
      <div class="field"><button class="btn primary" @click="generate">生成</button></div>
    </div>

    <div v-if="generated.length" style="margin-top: 12px">
      <div class="flex" style="justify-content: space-between">
        <span class="small muted">刚生成 {{ generated.length }} 张，点击复制全部</span>
        <button class="btn sm" @click="copy(generated.join('\n'))">复制全部</button>
      </div>
      <div class="code-block" style="margin-top: 8px">{{ generated.join('\n') }}</div>
    </div>
  </div>

  <div class="card">
    <div class="card-head">
      <h2>卡密列表</h2>
      <span class="card-sub">{{ total }} 条</span>
      <div class="spacer"></div>
      <select v-model="q.scope" style="width: 150px" @change="search">
        <option value="">全部范围</option>
        <option value="app">应用卡密</option>
        <option value="platform">平台卡密</option>
      </select>
      <select v-model="q.appid" style="width: 220px" @change="pickApp">
        <option value="">全部应用</option>
        <option v-for="a in apps" :key="a.id" :value="a.appid">{{ a.name }}（{{ a.appid }}）</option>
      </select>
      <select v-model="q.kind" style="width: 120px" @change="search">
        <option value="">全部类型</option>
        <option value="coin">金币</option>
        <option value="vip">会员</option>
      </select>
      <select v-model="q.status" style="width: 130px" @change="search">
        <option value="">全部状态</option>
        <option value="unused">未使用</option>
        <option value="used">已使用</option>
        <option value="revoked">已作废</option>
        <option value="expired">已过期</option>
      </select>
      <input v-model.trim="q.keyword" placeholder="卡密号" style="width: 150px" @keyup.enter="search" />
      <button class="btn sm" @click="search">搜索</button>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!list.length" class="empty">暂无卡密</div>

    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>卡密</th>
            <th>范围</th>
            <th>所属应用</th>
            <th>类型</th>
            <th class="right">面值</th>
            <th>状态</th>
            <th>批次</th>
            <th>使用者</th>
            <th>使用时间</th>
            <th class="right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in list" :key="r.id">
            <td class="mono">{{ r.code }}</td>
            <td>
              <span class="badge" :class="r.scope === 'platform' ? 'indigo' : 'gray'">{{ r.scope === 'platform' ? '平台' : '应用' }}</span>
            </td>
            <td class="small muted">{{ r.scope === 'platform' ? '平台本体' : (r.app || '—') }}</td>
            <td>{{ r.kind === 'vip' ? '会员天数' : '金币' }}</td>
            <td class="right">{{ r.amount }}</td>
            <td><span class="badge" :class="statusBadge(r.status)">{{ statusText(r.status) }}</span></td>
            <td class="small muted">{{ r.batch || '-' }}</td>
            <td class="small muted">{{ r.used_by || '-' }}</td>
            <td class="small nowrap">{{ r.used_at ? fmtTime(r.used_at) : '-' }}</td>
            <td class="right nowrap">
              <button class="btn ghost sm" @click="copy(r.code)">复制</button>
              <button v-if="r.status === 'unused'" class="btn ghost sm" @click="revoke(r)">作废</button>
              <button v-if="r.status !== 'used'" class="btn ghost sm" style="color: var(--red)" @click="remove(r)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="pages > 1" class="pager">
      <button class="btn sm" :disabled="q.page <= 1" @click="((q.page--), load())">上一页</button>
      <span class="small muted">{{ q.page }} / {{ pages }}</span>
      <button class="btn sm" :disabled="q.page >= pages" @click="((q.page++), load())">下一页</button>
    </div>
  </div>
</template>

<style scoped>
.pager {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>
