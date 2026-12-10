<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { post, call, fmtDate } from '../api.js'
import { pstore } from '../pstore.js'
import { toast } from '../toast.js'

/**
 * 全站应用
 *
 * 平台可以跨站长看到所有应用：冻结（终端用户立刻被拒）、改名、迁移归属、删除。
 * 站长自己也能看到冻结状态，但只有平台能解冻。
 */

const q = reactive({ keyword: '', boss_id: '', status: '', page: 1, size: 20 })
const list = ref([])
const total = ref(0)
const loading = ref(false)
const pages = computed(() => Math.max(1, Math.ceil(total.value / q.size)))

/* 站长下拉（用于筛选与迁移） */
const bosses = ref([])

async function loadBosses() {
  const r = await post('/platform/api/boss_list', { size: 200, page: 1 })
  if (r.code === '1') bosses.value = r.list
}

async function load() {
  loading.value = true
  const r = await post('/platform/api/app_list', { ...q })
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

onMounted(() => {
  loadBosses()
  load()
})

const freezeOpen = ref(null)
const freezeReason = ref('')

function askFreeze(row) {
  if (row.status === 'frozen') return unfreeze(row)
  freezeOpen.value = row
  freezeReason.value = '违反平台规则'
}

async function doFreeze() {
  const r = await call('/platform/api/app_update', {
    id: freezeOpen.value.id,
    status: 'frozen',
    reason: freezeReason.value,
  })
  if (r.code === '1') {
    freezeOpen.value = null
    load()
  }
}

async function unfreeze(row) {
  if (!confirm(`解冻应用「${row.name}」？终端用户将立即恢复访问。`)) return
  const r = await call('/platform/api/app_update', { id: row.id, status: 'normal' })
  if (r.code === '1') load()
}

/* 改名 */
const renameOpen = ref(null)
const renameValue = ref('')

function askRename(row) {
  renameOpen.value = row
  renameValue.value = row.name
}

async function doRename() {
  if (!renameValue.value.trim()) return toast.error('名称不能为空')
  const r = await call('/platform/api/app_update', { id: renameOpen.value.id, name: renameValue.value })
  if (r.code === '1') {
    renameOpen.value = null
    load()
  }
}

/* 迁移 */
const moveOpen = ref(null)
const moveTo = ref('')

function askMove(row) {
  moveOpen.value = row
  moveTo.value = ''
}

async function doMove() {
  if (!moveTo.value) return toast.error('请选择目标站长')
  if (!confirm(`把应用「${moveOpen.value.name}」迁移给 ${moveTo.value}？迁移后原站长的后台将看不到它。`)) return
  const r = await call('/platform/api/app_transfer', { id: moveOpen.value.id, boss_id: moveTo.value })
  if (r.code === '1') {
    moveOpen.value = null
    load()
  }
}

async function removeApp(row) {
  if (!confirm(`删除应用「${row.name}」（${row.appid}）？\n\n其下终端用户、订单、卡密、文档、社区数据都会一并删除，不可恢复。`)) return
  const typed = prompt('输入 appid 以确认删除')
  if (typed !== row.appid) return toast.error('appid 不一致，已取消')
  const r = await call('/platform/api/app_delete', { id: row.id })
  if (r.code === '1') load()
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <h2>全部应用</h2>
      <span class="card-sub">{{ total }} 个</span>
      <span class="spacer"></span>
      <input v-model="q.keyword" placeholder="应用名 / appid" style="width: 180px" @keyup.enter="search" />
      <select v-model="q.boss_id" style="width: 150px" @change="search">
        <option value="">全部站长</option>
        <option v-for="b in bosses" :key="b.id" :value="b.id">{{ b.username }}</option>
      </select>
      <select v-model="q.status" style="width: 120px" @change="search">
        <option value="">全部状态</option>
        <option value="normal">正常</option>
        <option value="frozen">已冻结</option>
      </select>
      <button class="btn sm" @click="search">搜索</button>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!list.length" class="empty">没有符合条件的应用</div>

    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>应用</th>
            <th>appid</th>
            <th>归属站长</th>
            <th class="right">终端用户</th>
            <th class="right">帖子</th>
            <th>创建</th>
            <th>状态</th>
            <th class="right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in list" :key="a.id">
            <td><b>{{ a.name || '未命名应用' }}</b></td>
            <td class="mono small">{{ a.appid }}</td>
            <td class="small">{{ a.boss }}</td>
            <td class="right">{{ a.users }}</td>
            <td class="right">{{ a.posts }}</td>
            <td class="small muted nowrap">{{ fmtDate(a.created) }}</td>
            <td>
              <span class="badge" :class="a.status === 'frozen' ? 'amber' : 'green'">
                {{ a.status === 'frozen' ? '冻结' : '正常' }}
              </span>
              <div v-if="a.reason" class="small muted" style="max-width: 150px">{{ a.reason }}</div>
            </td>
            <td class="right nowrap">
              <button class="btn ghost sm" @click="askRename(a)">改名</button>
              <button v-if="pstore.admin?.role === 'owner'" class="btn ghost sm" @click="askMove(a)">迁移</button>
              <button class="btn ghost sm" :class="{ danger: a.status !== 'frozen' }" @click="askFreeze(a)">
                {{ a.status === 'frozen' ? '解冻' : '冻结' }}
              </button>
              <button v-if="pstore.admin?.role === 'owner'" class="btn ghost sm danger" @click="removeApp(a)">删除</button>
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

  <div v-if="freezeOpen" class="modal-mask" @click.self="freezeOpen = null">
    <div class="modal" style="max-width: 440px">
      <div class="modal-head">冻结应用 · {{ freezeOpen.name }}</div>
      <div class="modal-body">
        <p class="small muted" style="margin-top: 0">
          冻结后该应用的所有终端接口（登录 / 注册 / 商城 / 社区…）都会返回「该应用已被平台暂停服务」，
          但站长仍可登录后台查看数据。
        </p>
        <div class="field">
          <label>冻结原因（会展示给终端用户与站长）</label>
          <input v-model="freezeReason" />
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="freezeOpen = null">取消</button>
        <button class="btn primary" @click="doFreeze">确认冻结</button>
      </div>
    </div>
  </div>

  <div v-if="renameOpen" class="modal-mask" @click.self="renameOpen = null">
    <div class="modal" style="max-width: 420px">
      <div class="modal-head">修改应用名 · {{ renameOpen.appid }}</div>
      <div class="modal-body">
        <div class="field"><label>应用名称</label><input v-model="renameValue" /></div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="renameOpen = null">取消</button>
        <button class="btn primary" @click="doRename">保存</button>
      </div>
    </div>
  </div>

  <div v-if="moveOpen" class="modal-mask" @click.self="moveOpen = null">
    <div class="modal" style="max-width: 440px">
      <div class="modal-head">迁移归属 · {{ moveOpen.name }}</div>
      <div class="modal-body">
        <div class="field">
          <label>当前站长</label>
          <input :value="moveOpen.boss" disabled />
        </div>
        <div class="field">
          <label>目标站长</label>
          <select v-model="moveTo">
            <option value="">请选择</option>
            <option v-for="b in bosses" :key="b.id" :value="b.id">{{ b.username }}（{{ b.apps }} 个应用）</option>
          </select>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="moveOpen = null">取消</button>
        <button class="btn primary" @click="doMove">确认迁移</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pager { display: flex; align-items: center; gap: 12px; justify-content: flex-end; margin-top: 14px; }
</style>
