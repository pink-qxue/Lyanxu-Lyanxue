<script setup>
import { ref, onMounted, computed } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store } from '../store.js'
import { toast } from '../toast.js'

const appid = computed(() => store.appid)
const tab = ref('notice')

const notices = ref([])
const releases = ref([])
const docs = ref([])

const noticeForm = ref({ content: '' })
const releaseForm = ref({ edition: '', link: '', content: '', force: false })
const docForm = ref({ title: '', content: '' })
const editingDoc = ref(null)

async function load() {
  if (!appid.value) return
  const [n, r, d] = await Promise.all([
    post('/admin/api/notice_list', { appid: appid.value }),
    post('/admin/api/release_list', { appid: appid.value }),
    post('/admin/api/file_obtain_list', { appid: appid.value }),
  ])
  if (n.code === '1') notices.value = n.list
  if (r.code === '1') releases.value = r.list
  if (d.code === '1') docs.value = d.list
}

async function publishNotice() {
  if (!noticeForm.value.content.trim()) return toast.error('公告内容不能为空')
  const r = await call('/admin/api/notice_release', { appid: appid.value, content: noticeForm.value.content })
  if (r.code === '1') {
    noticeForm.value.content = ''
    load()
  }
}

async function delNotice(n) {
  if (!confirm('删除这条公告？')) return
  const r = await call('/admin/api/notice_delete', { appid: appid.value, id: n.id })
  if (r.code === '1') load()
}

async function publishRelease() {
  if (!releaseForm.value.edition.trim() || !releaseForm.value.link.trim()) return toast.error('版本号与下载链接必填')
  const { force, ...rest } = releaseForm.value
  const r = await call('/admin/api/update_release', { appid: appid.value, ...rest, force: force ? '1' : '0' })
  if (r.code === '1') {
    releaseForm.value = { edition: '', link: '', content: '', force: false }
    load()
  }
}

function editDoc(d) {
  editingDoc.value = d
  docForm.value = { title: d.title, content: d.content }
}

function resetDoc() {
  editingDoc.value = null
  docForm.value = { title: '', content: '' }
}

async function saveDoc() {
  if (!docForm.value.title.trim()) return toast.error('标题不能为空')
  const path = editingDoc.value ? '/admin/api/file_api_modify' : '/admin/api/file_api_establish'
  const body = { appid: appid.value, ...docForm.value }
  if (editingDoc.value) body.id = editingDoc.value.id
  const r = await call(path, body)
  if (r.code === '1') {
    resetDoc()
    load()
  }
}

async function delDoc(d) {
  if (!confirm(`删除文档「${d.title}」？`)) return
  const r = await call('/admin/api/file_api_delete', { appid: appid.value, id: d.id })
  if (r.code === '1') load()
}

/* ---------------- 邮件 ---------------- */
const mailForm = ref({ email: '', title: '', content: '' })
const mailBusy = ref(false)

async function sendMail() {
  if (!mailForm.value.email.trim()) return toast.error('收件邮箱不能为空')
  if (!mailForm.value.title.trim()) return toast.error('邮件标题不能为空')
  if (!mailForm.value.content.trim()) return toast.error('邮件内容不能为空')
  mailBusy.value = true
  const r = await call('/admin/api/email_send', { appid: appid.value, ...mailForm.value })
  mailBusy.value = false
  if (r.code === '1') {
    toast.success('邮件已发送')
    mailForm.value = { email: '', title: '', content: '' }
  }
}

onMounted(load)
</script>

<template>
  <div v-if="!appid" class="card"><div class="empty">请先在「我的应用」创建应用</div></div>

  <template v-else>
    <div class="card">
      <div class="tabs">
        <button :class="{ on: tab === 'notice' }" @click="tab = 'notice'">公告</button>
        <button :class="{ on: tab === 'release' }" @click="tab = 'release'">版本更新</button>
        <button :class="{ on: tab === 'doc' }" @click="tab = 'doc'">文档</button>
        <button :class="{ on: tab === 'mail' }" @click="tab = 'mail'">邮件</button>
      </div>

      <!-- 公告 -->
      <div v-if="tab === 'notice'">
        <div class="field"><label>新公告（App 读取最新一条）</label><textarea v-model="noticeForm.content"></textarea></div>
        <button class="btn primary" @click="publishNotice">发布公告</button>

        <div class="table-wrap" style="margin-top:16px">
          <table>
            <thead><tr><th>内容</th><th style="width:170px">时间</th><th class="right" style="width:80px">操作</th></tr></thead>
            <tbody>
              <tr v-for="n in notices" :key="n.id">
                <td style="white-space:pre-wrap">{{ n.content }}</td>
                <td class="small nowrap muted">{{ fmtTime(n.time) }}</td>
                <td class="right"><button class="btn ghost sm" style="color:var(--red)" @click="delNotice(n)">删除</button></td>
              </tr>
              <tr v-if="!notices.length"><td colspan="3"><div class="empty">暂无公告</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 版本 -->
      <div v-if="tab === 'release'">
        <div class="row">
          <div class="field grow"><label>版本号</label><input v-model.trim="releaseForm.edition" placeholder="1.0.1" /></div>
          <div class="field grow" style="flex:2"><label>下载链接</label><input v-model.trim="releaseForm.link" placeholder="https://…/app.apk" /></div>
        </div>
        <div class="field"><label>更新说明</label><textarea v-model="releaseForm.content"></textarea></div>
        <label class="check" style="margin:0 0 12px">
          <input type="checkbox" v-model="releaseForm.force" />
          <span>强制更新（低于此版本号的客户端启动时必须升级）</span>
        </label>
        <button class="btn primary" @click="publishRelease">发布新版本</button>

        <div class="table-wrap" style="margin-top:16px">
          <table>
            <thead><tr><th>版本</th><th>链接</th><th>说明</th><th>强制</th><th>当前</th><th>时间</th></tr></thead>
            <tbody>
              <tr v-for="r in releases" :key="r.id">
                <td class="mono">{{ r.edition }}</td>
                <td class="small" style="max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ r.link }}</td>
                <td class="small muted" style="max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ r.content }}</td>
                <td><span v-if="r.force" class="badge amber">强制</span><span v-else class="small muted">否</span></td>
                <td><span v-if="r.latest" class="badge green">最新</span></td>
                <td class="small nowrap muted">{{ fmtTime(r.time) }}</td>
              </tr>
              <tr v-if="!releases.length"><td colspan="6"><div class="empty">暂无版本</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 文档 -->
      <div v-if="tab === 'doc'">
        <div class="grid grid-2">
          <div>
            <div class="field"><label>标题</label><input v-model.trim="docForm.title" /></div>
            <div class="field"><label>内容</label><textarea v-model="docForm.content" style="min-height:180px"></textarea></div>
            <div class="row">
              <button class="btn primary" @click="saveDoc">{{ editingDoc ? '保存修改' : '新建文档' }}</button>
              <button v-if="editingDoc" class="btn" @click="resetDoc">取消编辑</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>标题</th><th>更新时间</th><th class="right">操作</th></tr></thead>
              <tbody>
                <tr v-for="d in docs" :key="d.id">
                  <td>{{ d.title }}</td>
                  <td class="small muted nowrap">{{ fmtTime(d.modify) }}</td>
                  <td class="right nowrap">
                    <button class="btn ghost sm" @click="editDoc(d)">编辑</button>
                    <button class="btn ghost sm" style="color:var(--red)" @click="delDoc(d)">删除</button>
                  </td>
                </tr>
                <tr v-if="!docs.length"><td colspan="3"><div class="empty">暂无文档</div></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <!-- 邮件 -->
      <div v-if="tab === 'mail'">
        <div class="row">
          <div class="field grow"><label>收件邮箱</label><input v-model.trim="mailForm.email" placeholder="user@example.com" /></div>
          <div class="field grow" style="flex:2"><label>标题</label><input v-model.trim="mailForm.title" /></div>
        </div>
        <div class="field"><label>内容</label><textarea v-model="mailForm.content" style="min-height:150px"></textarea></div>
        <div class="row" style="align-items:center">
          <button class="btn primary" :disabled="mailBusy" @click="sendMail">{{ mailBusy ? '发送中…' : '发送邮件' }}</button>
          <span class="small muted">发件邮箱在「我的应用 → 邮件」里配置（SMTP），未配置会提示失败。</span>
        </div>
      </div>
    </div>
  </template>
</template>
