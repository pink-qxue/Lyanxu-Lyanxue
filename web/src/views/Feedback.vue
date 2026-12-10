<script setup>
import { ref, onMounted, computed } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store } from '../store.js'
import { toast } from '../toast.js'

const appid = computed(() => store.appid)
const list = ref([])
const pending = ref(0)
const replying = ref(null)
const replyText = ref('')
const filter = ref('all')

async function load() {
  if (!appid.value) return
  const r = await post('/admin/api/feedback_api_list', { appid: appid.value, limit: 200 })
  if (r.code === '1') {
    list.value = r.list
    pending.value = r.pending
  }
}

const shown = computed(() =>
  filter.value === 'all' ? list.value : list.value.filter((f) => f.status === filter.value),
)

function openReply(f) {
  replying.value = f
  replyText.value = f.reply || ''
}

async function sendReply() {
  if (!replyText.value.trim()) return toast.error('回复内容不能为空')
  const r = await call('/admin/api/feedback_reply', { appid: appid.value, id: replying.value.id, reply: replyText.value })
  if (r.code === '1') {
    replying.value = null
    load()
  }
}

async function remove(f) {
  if (!confirm('删除这条反馈？')) return
  const r = await call('/admin/api/feedback_api_delete', { appid: appid.value, id: f.id })
  if (r.code === '1') load()
}

async function clearAll() {
  if (!confirm('清空该应用的全部反馈？此操作不可恢复。')) return
  const r = await call('/admin/api/feedback_whole_delete', { appid: appid.value })
  if (r.code === '1') load()
}

onMounted(load)
</script>

<template>
  <div v-if="!appid" class="card"><div class="empty">请先在「我的应用」创建应用</div></div>

  <template v-else>
    <div class="card">
      <div class="card-head">
        <h2>用户反馈</h2>
        <span class="badge amber" v-if="pending">待处理 {{ pending }}</span>
        <div class="spacer"></div>
        <select v-model="filter" style="width:130px">
          <option value="all">全部</option>
          <option value="pending">待处理</option>
          <option value="replied">已回复</option>
        </select>
        <button class="btn sm" @click="load">刷新</button>
        <button class="btn sm danger" @click="clearAll">清空</button>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th style="width:120px">用户</th><th>内容</th><th>回复</th><th style="width:110px">状态</th><th style="width:150px">时间</th><th class="right" style="width:150px">操作</th></tr></thead>
          <tbody>
            <tr v-for="f in shown" :key="f.id">
              <td class="mono">{{ f.user }}</td>
              <td style="white-space:pre-wrap;max-width:320px">{{ f.content }}</td>
              <td class="small muted" style="white-space:pre-wrap;max-width:260px">{{ f.reply || '-' }}</td>
              <td><span class="badge" :class="f.status === 'replied' ? 'green' : 'amber'">{{ f.status === 'replied' ? '已回复' : '待处理' }}</span></td>
              <td class="small nowrap muted">{{ fmtTime(f.time) }}</td>
              <td class="right nowrap">
                <button class="btn ghost sm" @click="openReply(f)">回复</button>
                <button class="btn ghost sm" style="color:var(--red)" @click="remove(f)">删除</button>
              </td>
            </tr>
            <tr v-if="!shown.length"><td colspan="6"><div class="empty">暂无反馈</div></td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="replying" class="modal-mask" @click.self="replying = null">
      <div class="modal">
        <div class="modal-head">
          <span>回复 · {{ replying.user }}</span>
          <div class="spacer"></div>
          <button class="btn ghost sm" @click="replying = null">✕</button>
        </div>
        <div class="modal-body">
          <div class="code-block" style="background:var(--paper-3);color:var(--ink-2);margin-bottom:12px">{{ replying.content }}</div>
          <div class="field"><label>回复内容</label><textarea v-model="replyText" style="min-height:120px"></textarea></div>
        </div>
        <div class="modal-foot">
          <button class="btn" @click="replying = null">取消</button>
          <button class="btn primary" @click="sendReply">发送回复</button>
        </div>
      </div>
    </div>
  </template>
</template>
