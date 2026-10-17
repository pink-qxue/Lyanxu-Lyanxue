import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router.js'
import { loadMe, store } from './store.js'
import './style.css'

const app = createApp(App)
app.use(router)

loadMe().finally(() => {
  app.mount('#app')
  if (store.token && router.currentRoute.value.path === '/login') router.push('/')
})
