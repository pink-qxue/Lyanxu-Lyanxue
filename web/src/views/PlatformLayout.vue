<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { pstore, platformLogout } from '../pstore.js'
import { toasts } from '../toast.js'

/**
 * 平台后台外壳
 *
 * 和站长后台共用同一套视觉语言（纸白终端 + 橙色信号），
 * 靠顶部一条橙色信号带区分「这是平台层，不是某个站长的后台」。
 */

const route = useRoute()
const router = useRouter()
const title = computed(() => route.meta.title || '平台后台')
const collapsed = ref(false)

const navs = [
  { group: '总览', items: [{ to: '/platform', icon: '◈', label: '平台概览' }] },
  {
    group: '主体管理',
    items: [
      { to: '/platform/bosses', icon: '⚑', label: '站长管理' },
      { to: '/platform/apps', icon: '⌗', label: '全站应用' },
      { to: '/platform/users', icon: '◉', label: '终端用户' },
      { to: '/platform/redeem', icon: '▤', label: '卡密' },
    ],
  },
  {
    group: '平台',
    items: [
      { to: '/platform/square', icon: '✧', label: '站长社区' },
      { to: '/platform/logs', icon: '≡', label: '操作日志' },
      { to: '/platform/admins', icon: '☗', label: '平台管理员' },
      { to: '/platform/me', icon: '☺', label: '我的账号' },
    ],
  },
]

function onLogout() {
  platformLogout()
  router.push('/platform/login')
}
</script>

<template>
  <div class="plat-layout" :class="{ mini: collapsed }">
    <aside class="plat-side">
      <div class="plat-logo">
        <span class="mark">澜</span>
        <div v-show="!collapsed" class="txt">
          <b>平台控制台</b>
          <span>PLATFORM CONSOLE</span>
        </div>
      </div>

      <nav class="plat-nav">
        <template v-for="g in navs" :key="g.group">
          <div class="grp" v-show="!collapsed">{{ g.group }}</div>
          <router-link v-for="it in g.items" :key="it.to" :to="it.to" :title="it.label">
            <span class="ico">{{ it.icon }}</span>
            <span v-show="!collapsed">{{ it.label }}</span>
          </router-link>
        </template>
      </nav>

      <div class="plat-side-foot">
        <button class="mini-btn" @click="collapsed = !collapsed">{{ collapsed ? '»' : '«' }}</button>
        <span v-show="!collapsed">LYX / PLATFORM · v1.3</span>
      </div>
    </aside>

    <main class="plat-main">
      <header class="plat-top">
        <h1>{{ title }}</h1>
        <div class="spacer"></div>
        <span class="who">
          <b>{{ pstore.admin?.nickname || pstore.admin?.username || '' }}</b>
          <span class="role" :class="pstore.admin?.role">{{ pstore.admin?.role === 'owner' ? 'SUPER' : 'SUPPORT' }}</span>
        </span>
        <a class="btn sm" href="#/">站长后台</a>
        <button class="btn sm" @click="onLogout">退出</button>
      </header>

      <div class="plat-content">
        <router-view />
      </div>
    </main>

    <div class="toast-wrap">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.message }}</div>
    </div>
  </div>
</template>

<style scoped>
.plat-layout {
  display: flex;
  min-height: 100vh;
  background: var(--paper);
  background-image:
    linear-gradient(var(--line-3) 1px, transparent 1px),
    linear-gradient(90deg, var(--line-3) 1px, transparent 1px);
  background-size: 48px 48px;
  background-attachment: fixed;
}

/* 侧栏：与站长后台同款纸白，但顶部多一条橙色信号带 + 反白 logo 块 */
.plat-side {
  width: 218px;
  flex: 0 0 218px;
  background: var(--paper);
  border-right: 1px solid var(--line);
  border-top: 3px solid var(--sig);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
  transition: width 0.16s ease, flex-basis 0.16s ease;
  z-index: 30;
}
.plat-layout.mini .plat-side { width: 62px; flex-basis: 62px; }

.plat-logo {
  display: flex; align-items: center; gap: 10px;
  padding: 17px 16px 15px;
  border-bottom: 1px solid var(--line-2);
}
.plat-logo .mark {
  width: 30px; height: 30px; flex: 0 0 30px;
  background: var(--ink); color: var(--paper);
  display: grid; place-items: center;
  font-weight: 700; font-size: 15px;
  position: relative;
}
.plat-logo .mark::after {
  content: '';
  position: absolute; right: -3px; bottom: -3px;
  width: 7px; height: 7px; background: var(--sig);
}
.plat-logo .txt { display: flex; flex-direction: column; line-height: 1.25; overflow: hidden; white-space: nowrap; }
.plat-logo b { color: var(--ink); font-size: 13px; letter-spacing: 0.08em; }
.plat-logo span {
  color: var(--faint); font-size: 9px; letter-spacing: 0.2em;
  font-family: var(--mono);
}

.plat-nav { flex: 1; overflow-y: auto; padding: 4px 0 10px; }
.plat-nav .grp {
  color: var(--faint); font-size: 10px; letter-spacing: 0.22em;
  font-family: var(--mono); text-transform: uppercase;
  padding: 15px 18px 6px; white-space: nowrap;
}
.plat-nav a {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 18px; color: var(--ink-2); font-size: 13px;
  white-space: nowrap; overflow: hidden;
  border: none; border-left: 2px solid transparent;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
}
.plat-nav a:hover { background: var(--paper-3); color: var(--ink); }
.plat-nav a.router-link-active {
  background: var(--paper-3);
  color: var(--ink);
  border-left-color: var(--sig);
  font-weight: 600;
}
.plat-nav .ico { width: 16px; text-align: center; opacity: 0.6; font-size: 12px; }
.plat-nav a.router-link-active .ico { opacity: 1; color: var(--sig); }

.plat-side-foot {
  border-top: 1px solid var(--line-2);
  padding: 11px 14px;
  display: flex; align-items: center; gap: 8px;
  color: var(--faint); font-size: 10px; font-family: var(--mono);
  letter-spacing: 0.1em; white-space: nowrap; overflow: hidden;
}
.mini-btn {
  border: 1px solid var(--line-2); background: transparent; color: var(--muted);
  width: 24px; height: 24px; border-radius: 0; cursor: pointer; flex: 0 0 24px;
  font-family: var(--mono); line-height: 1;
}
.mini-btn:hover { background: var(--ink); color: var(--paper); border-color: var(--ink); }

.plat-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.plat-top {
  height: 56px;
  background: rgba(236, 236, 231, 0.9);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--line);
  display: flex; align-items: center; gap: 12px; padding: 0 22px;
  position: sticky; top: 0; z-index: 20;
}
.plat-top h1 { font-size: 14px; margin: 0; font-weight: 700; letter-spacing: 0.06em; }
.plat-top h1::before { content: '▍'; color: var(--sig); margin-right: 6px; font-size: 12px; }
.plat-top .spacer { flex: 1; }
.plat-top .who { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-family: var(--mono); }
.plat-top .role {
  font-size: 9.5px; padding: 1px 5px; letter-spacing: 0.12em;
  border: 1px solid var(--sig-line); color: var(--sig);
}
.plat-top .role.support { border-color: var(--line); color: var(--muted); }

.plat-content { padding: 22px; max-width: 1320px; width: 100%; }

@media (max-width: 860px) {
  .plat-side { width: 62px; flex-basis: 62px; }
  .plat-logo .txt, .plat-nav .grp, .plat-nav a span:not(.ico), .plat-side-foot span { display: none !important; }
  .plat-content { padding: 14px; }
}
</style>
