<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { post } from '../api.js'
import { setToken } from '../store.js'
import { toast } from '../toast.js'

const router = useRouter()
/* 三个入口：通行证登录 / 本站账号登录 / 注册站长 */
const tab = ref('passport')
const busy = ref(false)
const form = ref({ username: '', password: '', email: '' })
const passport = ref({ enabled: false, base: '', brand: '澜枢通行证' })

async function loadPassport() {
  const r = await post('/admin/api/passport_config', {})
  if (r.code === '1') {
    passport.value = { enabled: r.enabled === 'true', base: r.base || '', brand: r.brand || '澜枢通行证' }
  }
  // 通行证没开就直接落到本站账号，别给一个点了就报错的入口
  if (!passport.value.enabled) tab.value = 'local'
}

const isPassport = () => tab.value === 'passport'
const isRegister = () => tab.value === 'register'

async function submit() {
  if (busy.value) return
  if (!form.value.username || !form.value.password) return toast.error('账号和密码不能为空')
  if (isRegister() && form.value.password.length < 6) return toast.error('密码不能少于 6 位')

  busy.value = true
  try {
    let path = '/admin/api/login'
    if (isPassport()) path = '/admin/api/passport_login'
    if (isRegister()) path = '/admin/api/register'

    const r = await post(path, {
      username: form.value.username,
      password: form.value.password,
      email: form.value.email,
    })
    if (r.code !== '1') return toast.error(r.msg || '操作失败')
    setToken(r.token, r.admin, r.apps, r.platform_token)
    toast.success(r.msg || (isRegister() ? '注册成功' : '登录成功'))
    router.push('/')
  } finally {
    busy.value = false
  }
}

onMounted(loadPassport)
</script>

<template>
  <div class="auth-wrap">
    <div class="auth-card">
      <h1>澜枢 · 涟雪云</h1>
      <p>Lyanxu Lyanxue · App 后端即服务</p>

      <div class="auth-tabs auth-tabs-3">
        <button v-if="passport.enabled" :class="{ on: tab === 'passport' }" @click="tab = 'passport'">澜枢通行证</button>
        <button :class="{ on: tab === 'local' }" @click="tab = 'local'">本站账号</button>
        <button :class="{ on: tab === 'register' }" @click="tab = 'register'">注册站长</button>
      </div>

      <p v-if="isPassport()" class="small muted" style="margin:0 0 14px">
        用澜枢统一账号登录，<span class="mono">{{ passport.base || 'lyanxu.cn' }}</span> 注册的账号在涟雪云、传枢阁通用。
      </p>

      <form @submit.prevent="submit">
        <div class="field">
          <label>{{ isPassport() ? '澜枢通行证账号' : '账号' }}</label>
          <input
            v-model.trim="form.username"
            :placeholder="isPassport() ? '在澜枢注册的用户名' : '站长账号'"
            autocomplete="username"
          />
        </div>
        <div class="field">
          <label>密码</label>
          <input
            v-model="form.password"
            type="password"
            placeholder="至少 6 位"
            :autocomplete="isRegister() ? 'new-password' : 'current-password'"
          />
        </div>
        <div class="field" v-if="isRegister()">
          <label>邮箱（可选，用于找回密码）</label>
          <input v-model.trim="form.email" placeholder="you@example.com" />
        </div>

        <button class="btn primary" style="width:100%;margin-top:6px" :disabled="busy">
          {{ busy ? '处理中…' : isRegister() ? '注册并登录' : '登录' }}
        </button>
      </form>

      <p v-if="isPassport()" class="small muted" style="margin:6px 0 0">
        没有澜枢账号？<a :href="(passport.base || 'http://lyanxu.cn:106') + '/#register'" target="_blank" rel="noopener">去澜枢注册</a>
      </p>
    </div>
  </div>
</template>
