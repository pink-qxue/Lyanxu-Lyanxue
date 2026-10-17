<script setup>
import { ref, onMounted } from 'vue'
import { post, call, upload, fmtTime } from '../api.js'
import { toast } from '../toast.js'

const list = ref([])
const form = ref({ title: '', link: '', version_tag: 'V3', content: '' })
const file = ref(null)
const busy = ref(false)

async function load() {
  const r = await post('/admin/api/source_list', { scope: 'all' })
  if (r.code === '1') list.value = r.list
}

function pick(e) {
  file.value = e.target.files?.[0] || null
}

async function submit() {
  if (!form.value.title.trim()) return toast.error('请填写标题')
  if (!file.value && !form.value.link.trim()) return toast.error('请选择源码包或填写下载链接')

  busy.value = true
  try {
    let r
    if (file.value) {
      r = await upload('/admin/api/source_upload', file.value, {
        title: form.value.title,
        version_tag: form.value.version_tag,
        content: form.value.content,
      })
    } else {
      r = await call('/admin/api/source_upload', form.value)
    }
    if (r.code === '1') {
      toast.success('已提交，等待审核')
      form.value = { title: '', link: '', version_tag: 'V3', content: '' }
      file.value = null
      load()
    }
  } finally {
    busy.value = false
  }
}

async function adopt(s) {
  const r = await call('/admin/api/source_adopt', { id: s.id })
  if (r.code === '1') load()
}

async function reject(s) {
  const note = prompt('不通过原因（可选）') ?? null
  if (note === null) return
  const r = await call('/admin/api/source_no', { id: s.id, note })
  if (r.code === '1') load()
}

const badge = (s) => ({ pending: 'amber', approved: 'green', rejected: 'red' }[s] || 'gray')
const label = (s) => ({ pending: '待审核', approved: '已通过', rejected: '未通过' }[s] || s)

onMounted(load)
</script>

<template>
  <div class="card">
    <div class="card-head"><h2>上传对接实例</h2><div class="spacer"></div><span class="card-sub">V3 / V5 源码包，20MB 以内</span></div>
    <div class="row">
      <div class="field grow"><label>标题</label><input v-model.trim="form.title" placeholder="如：XX 社区 V5 源码" /></div>
      <div class="field" style="width:120px"><label>版本</label>
        <select v-model="form.version_tag"><option>V3</option><option>V5</option></select>
      </div>
      <div class="field grow"><label>源码包（或填下载链接）</label><input type="file" @change="pick" /></div>
    </div>
    <div class="field"><label>说明</label><textarea v-model="form.content" style="min-height:70px"></textarea></div>
    <button class="btn primary" :disabled="busy" @click="submit">{{ busy ? '上传中…' : '提交审核' }}</button>
  </div>

  <div class="card">
    <div class="card-head"><h2>源码审核</h2><div class="spacer"></div>
      <button class="btn sm" @click="load">刷新</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>标题</th><th>版本</th><th>作者</th><th>状态</th><th>时间</th><th class="right">操作</th></tr></thead>
        <tbody>
          <tr v-for="s in list" :key="s.id">
            <td>
              <div>{{ s.title }}</div>
              <a v-if="s.link" :href="s.link" target="_blank" class="small mono">{{ s.link }}</a>
            </td>
            <td>{{ s.version }}</td>
            <td class="small">{{ s.author }}</td>
            <td><span class="badge" :class="badge(s.status)">{{ label(s.status) }}</span></td>
            <td class="small nowrap muted">{{ fmtTime(s.time) }}</td>
            <td class="right nowrap">
              <button v-if="s.status !== 'approved'" class="btn ghost sm" @click="adopt(s)">通过</button>
              <button v-if="s.status !== 'rejected'" class="btn ghost sm" style="color:var(--red)" @click="reject(s)">不通过</button>
            </td>
          </tr>
          <tr v-if="!list.length"><td colspan="6"><div class="empty">暂无源码</div></td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
