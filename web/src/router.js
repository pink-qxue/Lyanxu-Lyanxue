import { createRouter, createWebHashHistory } from 'vue-router'
import { store } from './store.js'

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

const routes = [
  { path: '/login', component: Login, meta: { public: true, title: '登录' } },
  { path: '/', component: Dashboard, meta: { title: '概览' } },
  { path: '/users', component: Users, meta: { title: '用户管理' } },
  { path: '/redeem', component: Redeem, meta: { title: '卡密' } },
  { path: '/shop', component: Shop, meta: { title: '商城' } },
  { path: '/content', component: Content, meta: { title: '内容发布' } },
  { path: '/sources', component: Sources, meta: { title: '源码审核' } },
  { path: '/feedback', component: Feedback, meta: { title: '用户反馈' } },
  { path: '/apps', component: Apps, meta: { title: '我的应用' } },
  { path: '/settings', component: Settings, meta: { title: '个人中心' } },
  { path: '/apidocs', component: ApiDocs, meta: { title: '接口文档' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export const router = createRouter({ history: createWebHashHistory(), routes })

router.beforeEach((to) => {
  if (!to.meta.public && !store.token) return '/login'
  if (to.path === '/login' && store.token) return '/'
  return true
})
