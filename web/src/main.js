import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router.js'
import { loadMe, store } from './store.js'
import { loadPlatformMe, pstore } from './pstore.js'
import './style.css'

const app = createApp(App)
app.use(router)

/* 两套后台的身份各拉一次；互不影响，没令牌的那个直接跳过 */
Promise.all([loadMe(), loadPlatformMe()]).finally(() => {
  app.mount('#app')
  const p = router.currentRoute.value.path
  if (store.token && p === '/login') router.push('/')
  if (pstore.token && p === '/platform/login') router.push('/platform')
})
