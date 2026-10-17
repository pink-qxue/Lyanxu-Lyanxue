import { reactive } from 'vue'
import { post } from './api.js'

export const store = reactive({
  token: localStorage.getItem('token') || '',
  admin: null,
  apps: [],
  appid: localStorage.getItem('appid') || '',
  ready: false,
})

export const currentApp = () => store.apps.find((a) => a.appid === store.appid) || null

export async function loadMe() {
  if (!store.token) {
    store.ready = true
    return
  }
  const r = await post('/admin/api/me', {})
  if (r.code === '1') {
    store.admin = r.admin
    store.apps = r.apps || []
    if (!store.apps.find((a) => a.appid === store.appid)) {
      store.appid = store.apps[0]?.appid || ''
      localStorage.setItem('appid', store.appid)
    }
  } else {
    logout()
  }
  store.ready = true
}

export function setToken(token, admin, apps) {
  store.token = token
  store.admin = admin
  store.apps = apps || []
  localStorage.setItem('token', token)
  if (!store.apps.find((a) => a.appid === store.appid)) {
    store.appid = store.apps[0]?.appid || ''
    localStorage.setItem('appid', store.appid)
  }
}

export function setApp(appid) {
  store.appid = appid
  localStorage.setItem('appid', appid)
}

export function logout() {
  store.token = ''
  store.admin = null
  store.apps = []
  localStorage.removeItem('token')
}
