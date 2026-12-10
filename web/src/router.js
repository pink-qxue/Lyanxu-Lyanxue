import { createRouter, createWebHashHistory } from 'vue-router'
import { store } from './store.js'
import { pstore } from './pstore.js'

import Login from './views/Login.vue'
import Dashboard from './views/Dashboard.vue'
import Users from './views/Users.vue'
import Redeem from './views/Redeem.vue'
import Shop from './views/Shop.vue'
import Content from './views/Content.vue'
import Sources from './views/Sources.vue'
import Feedback from './views/Feedback.vue'
import Apps from './views/Apps.vue'
import Settings from './views/Settings.vue'
import ApiDocs from './views/ApiDocs.vue'
import Forum from './views/Forum.vue'
import BossSquare from './views/BossSquare.vue'

/* 平台后台（最终管理员）—— 独立外壳 */
import PlatformLogin from './views/PlatformLogin.vue'
import PlatformLayout from './views/PlatformLayout.vue'
import PlatformHome from './views/PlatformHome.vue'
import PlatformBosses from './views/PlatformBosses.vue'
import PlatformApps from './views/PlatformApps.vue'
import PlatformUsers from './views/PlatformUsers.vue'
import PlatformRedeem from './views/PlatformRedeem.vue'
import PlatformLogs from './views/PlatformLogs.vue'
import PlatformAdmins from './views/PlatformAdmins.vue'
import PlatformMe from './views/PlatformMe.vue'

/**
 * 三层结构：
 *   站长后台（/login、/、/users…）    —— admin 表，管自己名下的应用
 *   平台后台（/platform/**）          —— platform_admins 表，管所有站长
 *   移动端 App 接口（/api/**）         —— 手机客户端调用
 */

const routes = [
  { path: '/login', component: Login, meta: { public: true, title: '登录' } },

  /* ---------------- 站长后台 ---------------- */
  { path: '/', component: Dashboard, meta: { title: '概览' } },
  { path: '/users', component: Users, meta: { title: '用户管理' } },
  { path: '/redeem', component: Redeem, meta: { title: '卡密' } },
  { path: '/shop', component: Shop, meta: { title: '商城' } },
  { path: '/content', component: Content, meta: { title: '内容发布' } },
  { path: '/sources', component: Sources, meta: { title: '源码审核' } },
  { path: '/feedback', component: Feedback, meta: { title: '用户反馈' } },
  { path: '/forum', component: Forum, meta: { title: '社区管理' } },
  { path: '/community', component: BossSquare, meta: { title: '站长社区' } },
  { path: '/apps', component: Apps, meta: { title: '我的应用' } },
  { path: '/settings', component: Settings, meta: { title: '个人中心' } },
  { path: '/apidocs', component: ApiDocs, meta: { title: '接口文档' } },

  /* ---------------- 平台后台 ---------------- */
  { path: '/platform/login', component: PlatformLogin, meta: { public: true, platform: true, title: '平台登录' } },
  {
    path: '/platform',
    component: PlatformLayout,
    meta: { platform: true },
    children: [
      { path: '', component: PlatformHome, meta: { platform: true, title: '平台概览' } },
      { path: 'bosses', component: PlatformBosses, meta: { platform: true, title: '站长管理' } },
      { path: 'apps', component: PlatformApps, meta: { platform: true, title: '全站应用' } },
      { path: 'users', component: PlatformUsers, meta: { platform: true, title: '终端用户' } },
      { path: 'redeem', component: PlatformRedeem, meta: { platform: true, title: '卡密' } },
      { path: 'square', component: BossSquare, props: { platform: true }, meta: { platform: true, title: '站长社区' } },
      { path: 'logs', component: PlatformLogs, meta: { platform: true, title: '操作日志' } },
      { path: 'admins', component: PlatformAdmins, meta: { platform: true, title: '平台管理员' } },
      { path: 'me', component: PlatformMe, meta: { platform: true, title: '我的账号' } },
    ],
  },

  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export const router = createRouter({ history: createWebHashHistory(), routes })

router.beforeEach((to) => {
  /* 平台后台只认平台令牌 */
  if (to.meta.platform) {
    if (!to.meta.public && !pstore.token) return '/platform/login'
    if (to.path === '/platform/login' && pstore.token) return '/platform'
    return true
  }
  /* 站长后台只认站长令牌 */
  if (!to.meta.public && !store.token) return '/login'
  if (to.path === '/login' && store.token) return '/'
  return true
})
