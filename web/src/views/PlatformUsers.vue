<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { post, call, fmtDate } from '../api.js'
import { toast } from '../toast.js'

/**
 * 终端用户（全平台）
 *
 * 平台唯一能看到「所有应用的普通用户」的地方。
 * 可以按应用筛、按账号搜，封禁后该用户在任何端都登不上。
 */

const q = reactive({ keyword: '', appid: '', page: 1, size: 20 })
const list = ref([])
const total = ref(0)
const loading = ref(false)
const pages = computed(() => Math.max(1, Math.ceil(total.value / q.size)))

const apps = ref([])

async function loadApps() {
  const r = await post('/platform/api/app_list', { size: 200, page: 1 })
  if (r.code === '1') apps.value = r.list
}

async function load() {
  loading.value = true
  const r = await post('/platform/api/user_list', { ...q })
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
  loadApps()
  load()
})

const banOpen = ref(null)
const banReason = ref('')

function askBan(u) {
  if (u.status === 'banned') return unban(u)
  banOpen.value = u
  banReason.value = '违反社区规范'
}

async function doBan() {
  const r = await call('/platform/api/user_update', { id: banOpen.value.id, status: 'banned', reason: banReason.value })
  if (r.code === '1') {
    banOpen.value = null
    load()
  }
}

async function unban(u) {
  if (!confirm(`解封用户「${u.username}」？`)) return
  const r = await call('/platform/api/user_update', { id: u.id, status: 'active' })
  if (r.code === '1') load()
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <h2>终端用户</h2>
      <span class="card-sub">{{ total }} 人</span>
      <span class="spacer"></span>
      <input v-model="q.keyword" placeholder="用户名" style="width: 160px" @keyup.enter="search" />
      <select v-model="q.appid" style="width: 200px" @change="search">
        <option value="">全部应用</option>
        <option v-for="a in apps" :key="a.id" :value="a.appid">{{ a.name }}（{{ a.appid }}）</option>
      </select>
      <button class="btn sm" @click="search">搜索</button>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!list.length" class="empty">没有符合条件的用户</div>

    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>用户名</th>
            <th>所属应用</th>
            <th class="right">金币</th>
            <th>会员</th>
            <th>注册</th>
            <th>状态</th>
            <th class="right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in list" :key="u.id">
            <td><b>{{ u.username }}</b></td>
            <td class="small muted">{{ u.app || '—' }}</td>
            <td class="right">{{ u.coins }}</td>
            <td>
              <span v-if="u.vip === 'true'" class="badge green">会员</span>
              <span v-else class="badge gray">普通</span>
            </td>
            <td class="small muted nowrap">{{ fmtDate(u.created) }}</td>
            <td>
              <span class="badge" :class="u.status === 'banned' ? 'red' : 'green'">{{ u.status === 'banned' ? '已封禁' : '正常' }}</span>
            </td>
            <td class="right">
              <button class="btn ghost sm" :class="{ danger: u.status !== 'banned' }" @click="askBan(u)">
                {{ u.status === 'banned' ? '解封' : '封禁' }}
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

  <div v-if="banOpen" class="modal-mask" @click.self="banOpen = null">
    <div class="modal" style="max-width: 420px">
      <div class="modal-head">封禁用户 · {{ banOpen.username }}</div>
      <div class="modal-body">
        <div class="field">
          <label>原因（记录在平台日志里）</label>
          <input v-model="banReason" />
        </div>
        <div class="small muted">封禁后该用户在其所属应用内无法登录，直至解封。</div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="banOpen = null">取消</button>
        <button class="btn primary" @click="doBan">确认封禁</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pager { display: flex; align-items: center; gap: 12px; justify-content: flex-end; margin-top: 14px; }
</style>
