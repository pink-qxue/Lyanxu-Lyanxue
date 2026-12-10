<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { post, call, fmtTime, fmtDate } from '../api.js'
import { pstore } from '../pstore.js'
import { toast } from '../toast.js'

/**
 * 站长管理
 *
 * 平台视角的「用户管理」：这里每一行是一个站长（一个后台账号），
 * 可以启停、重置密码、调会员、建号、删号，点进去看名下应用与数据。
 */

const q = reactive({ keyword: '', status: '', page: 1, size: 20 })
const list = ref([])
const total = ref(0)
const loading = ref(false)

const pages = computed(() => Math.max(1, Math.ceil(total.value / q.size)))

async function load() {
  loading.value = true
  const r = await post('/platform/api/boss_list', { ...q })
  loading.value = false
  if (r.code === '1') {
    list.value = r.list
    total.value = r.total
  } else toast.error(r.msg)
}

function search() {
  q.page = 1
  load()
}

onMounted(load)

/* ---------------- 详情弹窗 ---------------- */
const detail = ref(null)
const detailLoading = ref(false)

async function openDetail(row) {
  detailLoading.value = true
  detail.value = { boss: row, ready: false }
  const r = await post('/platform/api/boss_details', { id: row.id })
  detailLoading.value = false
  if (r.code === '1') detail.value = { ...r, ready: true }
  else {
    toast.error(r.msg)
    detail.value = null
  }
}

/* ---------------- 通用操作 ---------------- */
const busy = ref(false)

async function toggleStatus(row) {
  const next = row.status === 'active' ? 'disabled' : 'active'
  const tip = next === 'disabled' ? `禁用站长「${row.username}」？其名下应用将无法登录后台、App 接口也会拒绝服务。` : `恢复站长「${row.username}」？`
  if (!confirm(tip)) return
  busy.value = true
  const r = await call('/platform/api/boss_update', { id: row.id, status: next })
  busy.value = false
  if (r.code === '1') {
    row.status = next
    if (detail.value?.boss?.id === row.id && detail.value.ready) detail.value.boss.status = next
    load()
  }
}

const pwdOpen = ref(null)
const pwdValue = ref('')

function askPassword(row) {
  pwdOpen.value = row
  pwdValue.value = ''
}

async function savePassword() {
  if (pwdValue.value.length < 6) return toast.error('密码不能少于 6 位')
  const r = await call('/platform/api/boss_password', { id: pwdOpen.value.id, password: pwdValue.value })
  if (r.code === '1') pwdOpen.value = null
}

const vipOpen = ref(null)
const vipDays = ref(30)

function askVip(row) {
  vipOpen.value = row
  vipDays.value = 30
}

async function saveVip() {
  const d = Number(vipDays.value)
  if (!d) return toast.error('天数不能为 0')
  const r = await call('/platform/api/boss_vip', { id: vipOpen.value.id, days: d })
  if (r.code === '1') {
    vipOpen.value = null
    load()
    if (detail.value?.ready) openDetail(detail.value.boss)
  }
}

/* 建号 */
const createOpen = ref(false)
const cform = reactive({ username: '', password: '', email: '', qq: '' })

function openCreate() {
  Object.assign(cform, { username: '', password: '', email: '', qq: '' })
  createOpen.value = true
}

async function saveCreate() {
  const r = await call('/platform/api/boss_create', { ...cform })
  if (r.code === '1') {
    createOpen.value = false
    search()
  }
}

async function removeBoss(row) {
  if (pstore.admin?.role !== 'owner') return toast.error('只有超级管理员可以删除站长')
  if (!confirm(`删除站长「${row.username}」？\n\n这会**连带删除**其名下所有应用、终端用户、订单、卡密、文档、社区数据，且不可恢复。\n\n确认请输入 OK 后继续。`)) return
  const typed = prompt('再次确认：输入站长账号名以删除')
  if (typed !== row.username) return toast.error('账号名不一致，已取消')
  const r = await call('/platform/api/boss_delete', { id: row.id })
  if (r.code === '1') {
    detail.value = null
    load()
  }
}

/* 应用冻结（从详情里快捷操作） */
async function freezeApp(app, on) {
  const reason = on ? prompt('冻结原因（会返回给终端用户）', '违反平台规则') : ''
  if (on && reason === null) return
  const r = await call('/platform/api/app_update', { id: app.id, status: on ? 'frozen' : 'normal', reason: reason || '' })
  if (r.code === '1' && detail.value?.ready) openDetail(detail.value.boss)
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <h2>站长列表</h2>
      <span class="card-sub">{{ total }} 个账号</span>
      <span class="spacer"></span>
      <input v-model="q.keyword" placeholder="账号 / 邮箱 / QQ" style="width: 200px" @keyup.enter="search" />
      <select v-model="q.status" style="width: 120px" @change="search">
        <option value="">全部状态</option>
        <option value="active">正常</option>
        <option value="disabled">已禁用</option>
      </select>
      <button class="btn sm" @click="search">搜索</button>
      <button class="btn sm primary" @click="openCreate">+ 新建站长</button>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!list.length" class="empty">没有符合条件的站长</div>

    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>站长</th>
            <th>联系方式</th>
            <th class="right">应用</th>
            <th class="right">会员用户</th>
            <th>会员</th>
            <th>注册时间</th>
            <th>状态</th>
            <th class="right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in list" :key="b.id">
            <td>
              <a href="javascript:void 0" @click="openDetail(b)"><b>{{ b.username }}</b></a>
            </td>
            <td class="small muted">
              <div>{{ b.email || '—' }}</div>
              <div v-if="b.qq">QQ {{ b.qq }}</div>
            </td>
            <td class="right">{{ b.apps }}</td>
            <td class="right">{{ b.users_vip }}</td>
            <td>
              <span v-if="b.vip" class="badge green">至 {{ fmtDate(b.vip_time) }}</span>
              <span v-else class="badge gray">普通</span>
            </td>
            <td class="small muted nowrap">{{ fmtDate(b.created) }}</td>
            <td>
              <span class="badge" :class="b.status === 'active' ? 'green' : 'red'">{{ b.status === 'active' ? '正常' : '已禁用' }}</span>
            </td>
            <td class="right nowrap">
              <button class="btn ghost sm" @click="openDetail(b)">详情</button>
              <button class="btn ghost sm" @click="askPassword(b)">改密</button>
              <button class="btn ghost sm" @click="askVip(b)">会员</button>
              <button class="btn ghost sm" :class="{ danger: b.status === 'active' }" @click="toggleStatus(b)">
                {{ b.status === 'active' ? '禁用' : '恢复' }}
              </button>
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

  <!-- 详情 -->
  <div v-if="detail" class="modal-mask" @click.self="detail = null">
    <div class="modal" style="max-width: 680px">
      <div class="modal-head">
        <span>站长详情 · {{ detail.boss?.username }}</span>
        <span class="spacer"></span>
        <button class="btn ghost sm" @click="detail = null">关闭</button>
      </div>
      <div v-if="!detail.ready" class="modal-body empty">加载中…</div>
      <div v-else class="modal-body">
        <div class="dstats">
          <div><span>应用</span><b>{{ detail.stats.apps }}</b></div>
          <div><span>终端用户</span><b>{{ detail.stats.users }}</b></div>
          <div><span>今日新增</span><b>{{ detail.stats.users_today }}</b></div>
          <div><span>累计流水</span><b>¥{{ (detail.stats.revenue || 0).toFixed(2) }}</b></div>
        </div>

        <dl class="kv" style="margin: 16px 0">
          <dt>账号</dt><dd>{{ detail.boss.username }}</dd>
          <dt>邮箱</dt><dd>{{ detail.boss.email || '—' }}</dd>
          <dt>QQ</dt><dd>{{ detail.boss.qq || '—' }}</dd>
          <dt>会员到期</dt><dd>{{ detail.boss.vip_time ? fmtDate(detail.boss.vip_time) : '非会员' }}</dd>
          <dt>注册 / 更新</dt><dd>{{ fmtTime(detail.boss.created) }} · {{ fmtTime(detail.boss.updated) }}</dd>
          <dt>金币余额合计</dt><dd>{{ detail.stats.coins }}</dd>
          <dt>内容</dt><dd>帖子 {{ detail.stats.posts }} · 反馈 {{ detail.stats.feedbacks }}</dd>
          <dt>状态</dt>
          <dd>
            <span class="badge" :class="detail.boss.status === 'active' ? 'green' : 'red'">
              {{ detail.boss.status === 'active' ? '正常' : '已禁用' }}
            </span>
          </dd>
        </dl>

        <h3 class="sec-title">名下应用</h3>
        <div v-if="!detail.apps.length" class="empty" style="padding: 18px 0">还没有应用</div>
        <table v-else class="mini-table">
          <thead><tr><th>应用</th><th>appid</th><th>状态</th><th class="right">操作</th></tr></thead>
          <tbody>
            <tr v-for="ap in detail.apps" :key="ap.id">
              <td>{{ ap.name }}</td>
              <td class="mono small">{{ ap.appid }}</td>
              <td>
                <span class="badge" :class="ap.status === 'frozen' ? 'amber' : 'green'">{{ ap.status === 'frozen' ? '冻结' : '正常' }}</span>
              </td>
              <td class="right">
                <button class="btn ghost sm" @click="freezeApp(ap, ap.status !== 'frozen')">
                  {{ ap.status === 'frozen' ? '解冻' : '冻结' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="modal-foot">
        <button v-if="pstore.admin?.role === 'owner'" class="btn danger sm" @click="removeBoss(detail.boss)">删除站长</button>
        <span class="spacer" style="flex: 1"></span>
        <button class="btn sm" @click="detail = null">关闭</button>
      </div>
    </div>
  </div>

  <!-- 改密 -->
  <div v-if="pwdOpen" class="modal-mask" @click.self="pwdOpen = null">
    <div class="modal" style="max-width: 420px">
      <div class="modal-head">重置密码 · {{ pwdOpen.username }}</div>
      <div class="modal-body">
        <div class="field">
          <label>新密码（至少 6 位）</label>
          <input v-model="pwdValue" type="text" placeholder="建议 8 位以上随机字符" />
        </div>
        <div class="small muted">重置后请通过安全渠道告知站长，建议其登录后自行修改。</div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="pwdOpen = null">取消</button>
        <button class="btn primary" @click="savePassword">确认重置</button>
      </div>
    </div>
  </div>

  <!-- 会员 -->
  <div v-if="vipOpen" class="modal-mask" @click.self="vipOpen = null">
    <div class="modal" style="max-width: 420px">
      <div class="modal-head">调整会员 · {{ vipOpen.username }}</div>
      <div class="modal-body">
        <div class="field">
          <label>增减天数（负数表示扣减）</label>
          <input v-model.number="vipDays" type="number" />
        </div>
        <div class="row">
          <button v-for="d in [7, 30, 90, 365]" :key="d" class="btn sm" @click="vipDays = d">+{{ d }} 天</button>
          <button class="btn sm" @click="vipDays = -30">-30 天</button>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="vipOpen = null">取消</button>
        <button class="btn primary" @click="saveVip">确认</button>
      </div>
    </div>
  </div>

  <!-- 建号 -->
  <div v-if="createOpen" class="modal-mask" @click.self="createOpen = false">
    <div class="modal" style="max-width: 460px">
      <div class="modal-head">新建站长</div>
      <div class="modal-body">
        <div class="field"><label>账号</label><input v-model="cform.username" placeholder="字母 / 数字 / 下划线，3~64 位" /></div>
        <div class="field"><label>初始密码</label><input v-model="cform.password" placeholder="至少 6 位" /></div>
        <div class="field"><label>邮箱（选填）</label><input v-model="cform.email" /></div>
        <div class="field"><label>QQ（选填）</label><input v-model="cform.qq" /></div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="createOpen = false">取消</button>
        <button class="btn primary" @click="saveCreate">创建</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pager { display: flex; align-items: center; gap: 12px; justify-content: flex-end; margin-top: 14px; }

.dstats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.dstats div { background: var(--paper-3); border: 1px solid var(--line-3); border-radius: 0; padding: 10px 12px; }
.dstats span { display: block; color: var(--muted); font-size: 11.5px; }
.dstats b { font-size: 17px; }

.sec-title { font-size: 13.5px; margin: 18px 0 8px; color: var(--muted); font-weight: 600; }
.mini-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.mini-table th, .mini-table td { padding: 8px 10px; border-bottom: 1px solid var(--line-3); text-align: left; }
.mini-table th { background: var(--paper-2); color: var(--muted); font-size: 12px; }
</style>
