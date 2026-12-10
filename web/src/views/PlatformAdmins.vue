<script setup>
import { ref, reactive, onMounted } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { pstore, setPlatformToken } from '../pstore.js'
import { toast } from '../toast.js'

/**
 * 平台管理员账号
 *
 * owner 可以增删账号、改角色、重置密码；
 * support 只能看到列表（平台客服只做业务处理，不做账号管理）。
 */

const isOwner = () => pstore.admin?.role === 'owner'

const list = ref([])
const loading = ref(false)

async function load() {
  loading.value = true
  const r = await post('/platform/api/admins_list', {})
  loading.value = false
  if (r.code === '1') list.value = r.list
  else toast.error(r.msg)
}

onMounted(load)

const createOpen = ref(false)
const cform = reactive({ username: '', password: '', nickname: '', role: 'support' })

function openCreate() {
  Object.assign(cform, { username: '', password: '', nickname: '', role: 'support' })
  createOpen.value = true
}

async function doCreate() {
  const r = await call('/platform/api/admin_create', { ...cform })
  if (r.code === '1') {
    createOpen.value = false
    load()
  }
}

async function toggle(u) {
  if (u.id === pstore.admin?.id) return toast.error('不能禁用自己')
  const next = u.status === 'active' ? 'disabled' : 'active'
  const r = await call('/platform/api/admin_update', { id: u.id, status: next })
  if (r.code === '1') load()
}

async function changeRole(u) {
  const next = u.role === 'owner' ? 'support' : 'owner'
  if (!confirm(`把「${u.username}」的角色改为 ${next === 'owner' ? '超级管理员' : '客服'}？`)) return
  const r = await call('/platform/api/admin_update', { id: u.id, role: next })
  if (r.code === '1') load()
}

const pwdOpen = ref(null)
const pwdValue = ref('')

async function savePwd() {
  if (pwdValue.value.length < 6) return toast.error('密码不能少于 6 位')
  const r = await call('/platform/api/admin_update', { id: pwdOpen.value.id, password: pwdValue.value })
  if (r.code === '1') pwdOpen.value = null
}

async function remove(u) {
  if (u.id === pstore.admin?.id) return toast.error('不能删除自己')
  if (!confirm(`删除平台管理员「${u.username}」？`)) return
  const r = await call('/platform/api/admin_delete', { id: u.id })
  if (r.code === '1') load()
}

/* 我的账号改密码 */
const myOld = ref('')
const myNew = ref('')

async function changeMyPassword() {
  if (!myOld.value || myNew.value.length < 6) return toast.error('请填写原密码，新密码至少 6 位')
  const r = await call('/platform/api/password', { oldpass: myOld.value, newpass: myNew.value })
  if (r.code === '1') {
    myOld.value = ''
    myNew.value = ''
  }
}
</script>

<template>
  <div class="grid grid-2" style="align-items: start">
    <div class="card">
      <div class="card-head">
        <h2>平台管理员</h2>
        <span class="spacer"></span>
        <button v-if="isOwner()" class="btn sm primary" @click="openCreate">+ 新增</button>
      </div>
      <div v-if="loading" class="empty">加载中…</div>
      <div v-for="u in list" :key="u.id" class="prow">
        <span class="avatar">{{ (u.nickname || u.username).slice(0, 1).toUpperCase() }}</span>
        <div class="pmain">
          <div>
            <b>{{ u.nickname || u.username }}</b>
            <span class="mono small muted" style="margin-left: 6px">{{ u.username }}</span>
            <span v-if="u.role === 'owner'" class="badge indigo" style="margin-left: 6px">超管</span>
            <span v-else class="badge gray" style="margin-left: 6px">客服</span>
            <span v-if="u.status !== 'active'" class="badge red" style="margin-left: 6px">已禁用</span>
            <span v-if="u.id === pstore.admin?.id" class="badge green" style="margin-left: 6px">当前</span>
          </div>
          <div class="small muted">
            上次登录 {{ u.last_login_at ? u.last_login_at.slice(0, 16) : '从未' }}
            <span v-if="u.last_login_ip"> · {{ u.last_login_ip }}</span>
          </div>
        </div>
        <div v-if="isOwner() && u.id !== pstore.admin?.id" class="pacts">
          <button class="btn ghost sm" @click="changeRole(u)">改角色</button>
          <button class="btn ghost sm" @click="((pwdOpen = u), (pwdValue = ''))">改密</button>
          <button class="btn ghost sm" @click="toggle(u)">{{ u.status === 'active' ? '禁用' : '启用' }}</button>
          <button class="btn ghost sm danger" @click="remove(u)">删</button>
        </div>
      </div>
      <div class="small muted" style="margin-top: 12px">
        平台账号不开放自助注册。启动服务时会按 <span class="mono">PLATFORM_USER / PLATFORM_PASSWORD</span> 环境变量创建首个超管。
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h2>我的账号</h2></div>
      <dl class="kv" style="margin-bottom: 16px">
        <dt>账号</dt><dd class="mono">{{ pstore.admin?.username }}</dd>
        <dt>昵称</dt><dd>{{ pstore.admin?.nickname || '—' }}</dd>
        <dt>角色</dt><dd>{{ pstore.admin?.role === 'owner' ? '超级管理员' : '客服' }}</dd>
      </dl>

      <h3 class="sub">修改密码</h3>
      <div class="field"><label>原密码</label><input v-model="myOld" type="password" /></div>
      <div class="field"><label>新密码（≥6 位）</label><input v-model="myNew" type="password" /></div>
      <button class="btn primary sm" @click="changeMyPassword">保存新密码</button>
    </div>
  </div>

  <div v-if="createOpen" class="modal-mask" @click.self="createOpen = false">
    <div class="modal" style="max-width: 440px">
      <div class="modal-head">新增平台管理员</div>
      <div class="modal-body">
        <div class="field"><label>账号</label><input v-model="cform.username" placeholder="3~64 位字母数字下划线" /></div>
        <div class="field"><label>初始密码</label><input v-model="cform.password" placeholder="至少 6 位" /></div>
        <div class="field"><label>昵称</label><input v-model="cform.nickname" placeholder="显示在日志里的名字" /></div>
        <div class="field">
          <label>角色</label>
          <select v-model="cform.role">
            <option value="support">客服（业务处理，不能改账号/删数据）</option>
            <option value="owner">超级管理员（全部权限）</option>
          </select>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="createOpen = false">取消</button>
        <button class="btn primary" @click="doCreate">创建</button>
      </div>
    </div>
  </div>

  <div v-if="pwdOpen" class="modal-mask" @click.self="pwdOpen = null">
    <div class="modal" style="max-width: 400px">
      <div class="modal-head">重置密码 · {{ pwdOpen.username }}</div>
      <div class="modal-body">
        <div class="field"><label>新密码</label><input v-model="pwdValue" /></div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="pwdOpen = null">取消</button>
        <button class="btn primary" @click="savePwd">确认</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prow { display: flex; align-items: center; gap: 10px; padding: 11px 0; border-bottom: 1px dashed var(--line-3); }
.prow:last-of-type { border-bottom: none; }
.avatar {
  width: 32px; height: 32px; flex: 0 0 32px; border-radius: 0; display: grid; place-items: center;
  background: linear-gradient(135deg, var(--sig), var(--sig)); color: var(--paper-2); font-weight: 700; font-size: 13px;
}
.pmain { flex: 1; min-width: 0; }
.pacts { display: flex; gap: 2px; flex-wrap: wrap; justify-content: flex-end; }
.sub { font-size: 13px; margin: 6px 0 10px; color: var(--muted); font-weight: 600; }
</style>
