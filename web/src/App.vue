<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { store, setApp, logout } from './store.js'
import { toasts } from './toast.js'
import Intro from './components/Intro.vue'

const route = useRoute()
const router = useRouter()
const isLogin = computed(() => route.path === '/login')
const title = computed(() => route.meta.title || '')

/* ---------------- 开场动画 ----------------
 * 首次进入：完整版 15s；之后每次进入：精简版 2.6s；两者都可跳过（按钮 / Esc / 空格）
 */
const INTRO_KEY = 'lyx.intro.seen.v1'
const showIntro = ref(false)
const introTotal = ref(15000)
const introShort = ref(false)

onMounted(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let seen = false
  try {
    seen = localStorage.getItem(INTRO_KEY) === '1'
  } catch {
    seen = true
  }
  if (reduce) {
    introShort.value = true
    introTotal.value = 900
  } else if (seen) {
    introShort.value = true
    introTotal.value = 2600
  }
  showIntro.value = true

  /* 个人中心「重看完整开场」 */
  window.addEventListener('lyx:replay-intro', replayIntroFull)
})

function replayIntroFull() {
  introShort.value = false
  introTotal.value = 15000
  showIntro.value = true
}

function onIntroDone() {
  showIntro.value = false
  try {
    localStorage.setItem(INTRO_KEY, '1')
  } catch {
    /* 隐私模式下忽略 */
  }
}

const navs = [
  { group: '运营', items: [
    { to: '/', icon: '◈', label: '概览' },
    { to: '/users', icon: '◉', label: '用户管理' },
    { to: '/redeem', icon: '▣', label: '卡密' },
    { to: '/shop', icon: '◫', label: '商城' },
  ]},
  { group: '内容', items: [
    { to: '/content', icon: '▤', label: '公告 / 版本 / 文档' },
    { to: '/sources', icon: '⬒', label: '源码审核' },
    { to: '/feedback', icon: '✉', label: '用户反馈' },
  ]},
  { group: '系统', items: [
    { to: '/apps', icon: '⌘', label: '我的应用' },
    { to: '/settings', icon: '☺', label: '个人中心' },
    { to: '/apidocs', icon: '❰❱', label: '接口文档' },
  ]},
]

function onLogout() {
  logout()
  router.push('/login')
}
</script>

<template>
  <teleport to="body">
    <Intro v-if="showIntro" :total="introTotal" :short="introShort" @done="onIntroDone" />
  </teleport>

  <div v-if="isLogin">
    <router-view />
  </div>

  <div v-else class="layout">
    <aside class="sidebar">
      <div class="brand"><span class="dot"></span><span>澜枢 · 涟雪云</span></div>
      <nav class="nav">
        <template v-for="g in navs" :key="g.group">
          <div class="nav-group">{{ g.group }}</div>
          <router-link v-for="it in g.items" :key="it.to" :to="it.to">
            <span class="ico">{{ it.icon }}</span>{{ it.label }}
          </router-link>
        </template>
      </nav>
      <div class="sidebar-foot">Lyanxu Lyanxue · Node 版<br /><span style="font-size:11px">{{ store.admin?.username || '' }}</span></div>
    </aside>

    <main class="main">
      <header class="topbar">
        <h1>{{ title }}</h1>

        <select
          v-if="store.apps.length"
          :value="store.appid"
          @change="setApp($event.target.value)"
          style="width:auto;min-width:180px"
        >
          <option v-for="a in store.apps" :key="a.appid" :value="a.appid">{{ a.name }}（{{ a.appid }}）</option>
        </select>
        <span v-else class="badge amber">还没有应用</span>

        <div class="spacer"></div>
        <span class="small muted" v-if="store.admin">
          {{ store.admin.username }}
          <span v-if="store.admin.vip" class="badge green" style="margin-left:6px">会员</span>
          <span v-else class="badge gray" style="margin-left:6px">普通</span>
        </span>
        <button class="btn sm" @click="onLogout">退出</button>
      </header>

      <div class="content">
        <router-view />
      </div>
    </main>

    <div class="toast-wrap">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.message }}</div>
    </div>
  </div>
</template>
