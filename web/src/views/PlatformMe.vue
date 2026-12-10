<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { post, call } from '../api.js'
import { pstore, setPlatformToken, platformLogout } from '../pstore.js'

/**
 * 平台后台 · 我的账号
 */

const router = useRouter()

const oldPass = ref('')
const newPass = ref('')
const nickname = ref(pstore.admin?.nickname || '')
const email = ref(pstore.admin?.email || '')

async function changePassword() {
  if (!oldPass.value || newPass.value.length < 6) return
  const r = await call('/platform/api/password', { oldpass: oldPass.value, newpass: newPass.value })
  if (r.code === '1') {
    oldPass.value = ''
    newPass.value = ''
  }
}

async function saveProfile() {
  await call('/platform/api/admin_update', { id: pstore.admin.id, nickname: nickname.value, email: email.value })
  const me = await post('/platform/api/me', {})
  if (me.code === '1') setPlatformToken(pstore.token, me.admin)
}

function logout() {
  platformLogout()
  router.push('/platform/login')
}
</script>

<template>
  <div class="grid grid-2" style="align-items: start">
    <div class="card">
      <div class="card-head"><h2>账号信息</h2></div>
      <dl class="kv" style="margin-bottom: 16px">
        <dt>账号</dt><dd class="mono">{{ pstore.admin?.username }}</dd>
        <dt>角色</dt>
        <dd>
          <span class="badge" :class="pstore.admin?.role === 'owner' ? 'indigo' : 'gray'">
            {{ pstore.admin?.role === 'owner' ? '超级管理员' : '客服' }}
          </span>
        </dd>
        <dt>上次登录</dt>
        <dd>{{ pstore.admin?.last_login_at ? pstore.admin.last_login_at.slice(0, 16) : '—' }}</dd>
        <dt>登录 IP</dt><dd class="mono small">{{ pstore.admin?.last_login_ip || '—' }}</dd>
        <dt>创建时间</dt><dd class="small">{{ (pstore.admin?.created_at || '').slice(0, 16) }}</dd>
      </dl>

      <div class="field"><label>昵称（展示在操作日志）</label><input v-model="nickname" /></div>
      <div class="field"><label>邮箱</label><input v-model="email" /></div>
      <button class="btn primary sm" @click="saveProfile">保存资料</button>
    </div>

    <div class="card">
      <div class="card-head"><h2>安全</h2></div>
      <div class="field"><label>原密码</label><input v-model="oldPass" type="password" /></div>
      <div class="field"><label>新密码（≥6 位）</label><input v-model="newPass" type="password" /></div>
      <button class="btn primary sm" @click="changePassword">修改密码</button>

      <hr style="border: none; border-top: 1px solid var(--line-3); margin: 22px 0" />

      <p class="small muted" style="margin-top: 0">
        平台账号拥有全平台数据权限，建议开启独立的强密码，且不要与站长账号共用。
      </p>
      <button class="btn sm danger" @click="logout">退出平台后台</button>
    </div>
  </div>
</template>
