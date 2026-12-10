<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { pstore } from '../pstore.js'
import { toast } from '../toast.js'

/**
 * 平台操作日志
 *
 * 谁在什么时候动了谁的什么，全部留痕。
 * 排查「某个应用怎么突然不能用了」时，第一站就是这里。
 */

const q = reactive({ action: '', keyword: '', page: 1, size: 30 })
const list = ref([])
const total = ref(0)
const loading = ref(false)
const pages = computed(() => Math.max(1, Math.ceil(total.value / q.size)))

const ACTION_TEXT = {
  'platform.login': '登录平台',
  'platform.password': '修改密码',
  'platform.admin.create': '新建平台账号',
  'platform.admin.update': '修改平台账号',
  'platform.admin.delete': '删除平台账号',
  'boss.create': '新建站长',
  'boss.update': '修改站长',
  'boss.freeze': '禁用站长',
  'boss.password': '重置站长密码',
  'boss.vip': '调整站长会员',
  'boss.delete': '删除站长',
  'app.freeze': '冻结应用',
  'app.unfreeze': '解冻应用',
  'app.update': '修改应用',
  'app.transfer': '迁移应用',
  'app.delete': '删除应用',
  'user.ban': '封禁用户',
  'user.unban': '解封用户',
  'square.flag': '社区操作',
  'square.board.create': '新建板块',
  'square.board.delete': '删除板块',
}

const tone = (action) => {
  if (action.includes('delete') || action.includes('freeze') || action.includes('ban')) return 'red'
  if (action.includes('create') || action.includes('unfreeze') || action.includes('unban')) return 'green'
  return 'gray'
}

async function load() {
  loading.value = true
  const r = await post('/platform/api/log_list', { ...q })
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

async function clearAll() {
  if (pstore.admin?.role !== 'owner') return toast.error('只有超级管理员可以清空日志')
  if (!confirm('清空全部平台日志？此操作不可恢复。')) return
  const r = await call('/platform/api/log_clear', {})
  if (r.code === '1') search()
}

onMounted(load)
</script>

<template>
  <div class="card">
    <div class="card-head">
      <h2>操作日志</h2>
      <span class="card-sub">{{ total }} 条</span>
      <span class="spacer"></span>
      <select v-model="q.action" style="width: 160px" @change="search">
        <option value="">全部动作</option>
        <option value="boss">站长相关</option>
        <option value="app">应用相关</option>
        <option value="user">用户相关</option>
        <option value="platform">平台账号</option>
        <option value="square">社区</option>
      </select>
      <input v-model="q.keyword" placeholder="对象 / 操作人 / 说明" style="width: 200px" @keyup.enter="search" />
      <button class="btn sm" @click="search">搜索</button>
      <button class="btn sm danger" @click="clearAll">清空</button>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!list.length" class="empty">暂无日志</div>

    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>时间</th>
            <th>操作人</th>
            <th>动作</th>
            <th>对象</th>
            <th>说明</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in list" :key="l.id">
            <td class="small muted nowrap">{{ fmtTime(l.time) }}</td>
            <td class="nowrap">{{ l.actor }}</td>
            <td class="nowrap">
              <span class="badge" :class="tone(l.action)">{{ ACTION_TEXT[l.action] || l.action }}</span>
            </td>
            <td class="small">
              <span class="muted">{{ l.target_type }}</span>
              <b v-if="l.target_name" style="margin-left: 6px">{{ l.target_name }}</b>
            </td>
            <td class="small muted" style="max-width: 260px; word-break: break-all">{{ l.detail }}</td>
            <td class="mono small muted nowrap">{{ l.ip || '—' }}</td>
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
.pager { display: flex; align-items: center; gap: 12px; justify-content: flex-end; margin-top: 14px; }
</style>
