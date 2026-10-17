<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { post } from '../api.js'
import { setToken } from '../store.js'
import { toast } from '../toast.js'

const router = useRouter()
const mode = ref('login')
const busy = ref(false)
const form = ref({ username: '', password: '', email: '' })

async function submit() {
  if (busy.value) return
  if (!form.value.username || !form.value.password) return toast.error('账号和密码不能为空')
  if (mode.value === 'register' && form.value.password.length < 6) return toast.error('密码不能少于 6 位')

  busy.value = true
  try {
    const path = mode.value === 'login' ? '/admin/api/login' : '/admin/api/register'
    const r = await post(path, form.value)
    if (r.code !== '1') return toast.error(r.msg || '操作失败')
    setToken(r.token, r.admin, r.apps)
    toast.success(mode.value === 'login' ? '登录成功' : '注册成功')
    router.push('/')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="auth-wrap">
    <div class="auth-card">
      <h1>澜枢 · 涟雪云</h1>
      <p>Lyanxu Lyanxue · App 后端即服务</p>

      <div class="auth-tabs">
        <button :class="{ on: mode === 'login' }" @click="mode = 'login'">登录</button>
        <button :class="{ on: mode === 'register' }" @click="mode = 'register'">注册站长</button>
      </div>

      <form @submit.prevent="submit">
        <div class="field">
          <label>账号</label>
          <input v-model.trim="form.username" placeholder="站长账号" autocomplete="username" />
        </div>
        <div class="field">
          <label>密码</label>
          <input v-model="form.password" type="password" placeholder="至少 6 位" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" />
        </div>
        <div class="field" v-if="mode === 'register'">
          <label>邮箱（可选，用于找回密码）</label>
          <input v-model.trim="form.email" placeholder="you@example.com" />
        </div>

        <button class="btn primary" style="width:100%;margin-top:6px" :disabled="busy">
          {{ busy ? '处理中…' : mode === 'login' ? '登录' : '注册并登录' }}
        </button>
      </form>

      <p class="small muted" style="margin:16px 0 0">
        演示账号：<span class="mono">admin / admin123</span>
      </p>
    </div>
  </div>
</template>
