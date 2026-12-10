<script setup>
import { reactive, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { post } from '../api.js'
import { setPlatformToken, platformIntroSeen, markPlatformIntroSeen } from '../pstore.js'
import { toast } from '../toast.js'

/**
 * 平台后台登录（最终管理员）
 *
 * 与站长登录是两张完全独立的门：这里只认 platform_admins 表的账号。
 * 默认账号 platform / platform123，上线请立刻改。
 */

const router = useRouter()
const form = reactive({ username: '', password: '' })
const busy = reactive({ v: false })
const showPass = reactive({ v: false })

/* 与开场动画同款的入场：网格 → 校准环 → 文字，只是时长压缩到 1.4s / 2.4s */
const booting = reactive({ v: true })
let timer = 0

onMounted(() => {
  const total = platformIntroSeen() ? 1400 : 2400
  markPlatformIntroSeen()
  timer = window.setTimeout(() => (booting.v = false), total)
  try {
    form.username = localStorage.getItem('lyx.platform.last') || ''
  } catch {
    /* ignore */
  }
})

onBeforeUnmount(() => clearTimeout(timer))

async function submit() {
  if (!form.username || !form.password) return toast.error('请输入账号和密码')
  busy.v = true
  const r = await post('/platform/api/login', { username: form.username, password: form.password })
  busy.v = false
  if (r.code !== '1') return toast.error(r.msg || '登录失败')
  setPlatformToken(r.token, r.admin)
  try {
    localStorage.setItem('lyx.platform.last', form.username)
  } catch {
    /* ignore */
  }
  toast.success('欢迎回来，' + (r.admin.nickname || r.admin.username))
  router.push('/platform')
}
</script>

<template>
  <div class="pboot" :class="{ gone: !booting.v }">
    <div class="pboot-reticle">
      <svg viewBox="0 0 400 400" fill="none">
        <g class="spin" stroke="currentColor" stroke-width="1">
          <circle cx="200" cy="200" r="188" stroke-dasharray="2 9" />
          <circle cx="200" cy="200" r="176" stroke-dasharray="1 3" opacity=".45" />
        </g>
        <g stroke="currentColor" stroke-width="1" opacity=".5">
          <circle cx="200" cy="200" r="150" />
          <circle cx="200" cy="200" r="112" stroke-dasharray="7 7" />
          <path d="M200 6v58M200 336v58M6 200h58M336 200h58" />
        </g>
        <g stroke="currentColor" stroke-width="1.6" stroke-linecap="square">
          <path d="M200 128v144" />
          <path d="M138 164l124 72" />
          <path d="M262 164l-124 72" />
          <rect x="195.5" y="195.5" width="9" height="9" fill="currentColor" />
        </g>
      </svg>
    </div>
    <div class="pboot-txt">
      <b>澜枢 · 平台</b>
      <span>PLATFORM CONSOLE</span>
    </div>
  </div>

  <div class="auth-wrap">
    <div class="auth-card plat-card">
      <div class="pc-tag">
        <span class="pc-sq"></span>
        <span>PLATFORM / 最终管理员</span>
      </div>
      <h1>平台控制台</h1>
      <p>管理全平台站长、应用与终端用户。</p>

      <div class="field">
        <label>平台账号</label>
        <input v-model="form.username" placeholder="platform" autocomplete="username" @keyup.enter="submit" />
      </div>
      <div class="field">
        <label>密码</label>
        <div class="pass-wrap">
          <input
            v-model="form.password"
            :type="showPass.v ? 'text' : 'password'"
            placeholder="••••••••"
            autocomplete="current-password"
            @keyup.enter="submit"
          />
          <button type="button" class="pass-eye" @click="showPass.v = !showPass.v">{{ showPass.v ? 'HIDE' : 'SHOW' }}</button>
        </div>
      </div>

      <button class="btn primary" style="width: 100%; margin-top: 6px; padding: 9px" :disabled="busy.v" @click="submit">
        {{ busy.v ? '验证中…' : '进入平台后台' }}
      </button>

      <div class="auth-foot">
        <span class="small muted">站长入口 </span>
        <a href="#/login" class="small mono">/login</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 顶部橙色信号带，一眼区分「平台层」 */
.plat-card { border-top: 3px solid var(--sig); }

.pc-tag {
  display: flex; align-items: center; gap: 8px;
  font-family: var(--mono); font-size: 9.5px;
  letter-spacing: 0.2em; color: var(--muted);
  margin-bottom: 14px;
}
.pc-sq { width: 7px; height: 7px; background: var(--sig); }

.pass-wrap { position: relative; }
.pass-eye {
  position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
  border: none; background: transparent; color: var(--faint);
  cursor: pointer; font-size: 9.5px; font-family: var(--mono);
  letter-spacing: 0.12em; padding: 4px 6px;
}
.pass-eye:hover { color: var(--sig); }
.auth-foot { margin-top: 16px; text-align: center; }

/* ---------- 入场 ---------- */
.pboot {
  position: fixed; inset: 0; z-index: 300;
  background: var(--paper);
  background-image:
    linear-gradient(var(--line-3) 1px, transparent 1px),
    linear-gradient(90deg, var(--line-3) 1px, transparent 1px);
  background-size: 48px 48px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 22px;
  transition: opacity 0.42s ease, visibility 0.42s;
}
.pboot.gone { opacity: 0; visibility: hidden; }

.pboot-reticle {
  width: 260px; height: 260px; color: var(--ink);
  opacity: 0.75;
  animation: reticleIn 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.pboot-reticle svg { width: 100%; height: 100%; }
.spin { transform-origin: 200px 200px; animation: spin 26s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.pboot-txt { text-align: center; animation: rise 0.7s 0.3s cubic-bezier(0.22, 1, 0.36, 1) both; }
.pboot-txt b { display: block; font-size: 17px; letter-spacing: 0.28em; color: var(--ink); }
.pboot-txt span {
  display: block; margin-top: 8px;
  font-family: var(--mono); font-size: 9.5px;
  letter-spacing: 0.36em; color: var(--sig);
}

@keyframes reticleIn { from { transform: scale(0.92); opacity: 0; } to { transform: none; opacity: 0.75; } }
@keyframes rise { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }
</style>
