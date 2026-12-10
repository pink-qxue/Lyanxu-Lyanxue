<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { post, call } from '../api.js'
import { store, setApp, loadMe } from '../store.js'
import { toast } from '../toast.js'

const list = ref([])
const selected = ref('')
const form = ref(null)
const showCreate = ref(false)
const newApp = ref({ name: '', appid: '' })
// 当前后台的访问地址，直接复制给 App 当服务器地址用
const baseUrl = window.location.origin

const current = computed(() => list.value.find((a) => a.appid === selected.value) || null)

async function load() {
  const r = await post('/admin/api/apps_list', {})
  if (r.code === '1') {
    list.value = r.list
    if (!selected.value || !list.value.find((a) => a.appid === selected.value)) {
      selected.value = store.appid || list.value[0]?.appid || ''
    }
    sync()
  }
}

function sync() {
  if (!current.value) return
  form.value = JSON.parse(JSON.stringify(current.value))
}

watch(selected, () => {
  sync()
  if (selected.value) {
    setApp(selected.value)
    loadMe()
  }
})

async function create() {
  if (!newApp.value.name.trim()) return toast.error('应用名称不能为空')
  const r = await call('/admin/api/api_create', newApp.value)
  if (r.code === '1') {
    showCreate.value = false
    newApp.value = { name: '', appid: '' }
    await load()
    selected.value = r.app.appid
    setApp(r.app.appid)
  }
}

async function save(section) {
  const base = { appid: form.value.appid }
  let r
  if (section === 'name') {
    r = await call('/admin/api/modify_api_name', { ...base, name: form.value.name })
  } else if (section === 'login') {
    r = await call('/admin/api/modify_api_login', {
      ...base,
      login_enabled: form.value.login_enabled,
      login_closed_msg: form.value.login_closed_msg,
    })
  } else if (section === 'register') {
    r = await call('/admin/api/modify_api_register', {
      ...base,
      register_enabled: form.value.register_enabled,
      register_closed_msg: form.value.register_closed_msg,
    })
    if (r.code === '1') {
      await call('/admin/api/modify_api_registerjb', { ...base, register_bonus: form.value.register_bonus }, { silent: true })
      await call('/admin/api/modify_api_registervip', {
        ...base,
        register_vip_only: form.value.register_vip_only,
        app_vip_only: form.value.app_vip_only,
      }, { silent: true })
    }
  } else if (section === 'sign') {
    r = await call('/admin/api/modify_api_sign', {
      ...base,
      sign_enabled: form.value.sign_enabled,
      sign_closed_msg: form.value.sign_closed_msg,
    })
    if (r.code === '1') await call('/admin/api/modify_api_signjb', { ...base, sign_bonus: form.value.sign_bonus }, { silent: true })
  } else if (section === 'shop') {
    r = await call('/admin/api/modify_api_shop', {
      ...base,
      shop_enabled: form.value.shop_enabled,
      shop_closed_msg: form.value.shop_closed_msg,
    })
  } else if (section === 'mail') {
    r = await call('/admin/api/modify_api_email', {
      ...base,
      mail_from: form.value.mail_from,
      mail_secret: form.value.mail_secret,
    })
  }
  if (r?.code === '1') await load()
}

async function resetSecret() {
  if (!confirm('重置密钥后，原 App 里配置的 key 会立即失效，确定继续？')) return
  const r = await call('/admin/api/api_secret_reset', { appid: form.value.appid })
  if (r.code === '1') load()
}

async function removeApp() {
  if (!confirm(`删除应用「${form.value.name}」及其全部用户、商品、卡密、文档？此操作不可恢复。`)) return
  const r = await call('/admin/api/api_delete', { appid: form.value.appid })
  if (r.code === '1') {
    selected.value = ''
    await loadMe()
    await load()
  }
}

function copy(text) {
  navigator.clipboard?.writeText(text).then(() => toast.success('已复制'))
}

onMounted(load)
</script>

<template>
  <div class="grid" style="grid-template-columns:260px minmax(0,1fr);align-items:start">
    <!-- 应用列表 -->
    <div class="card" style="padding:14px">
      <div class="card-head" style="margin-bottom:10px">
        <h2>应用</h2><div class="spacer"></div>
        <button class="btn sm primary" @click="showCreate = true">新建</button>
      </div>
      <div v-if="!list.length" class="empty" style="padding:20px 0">还没有应用</div>
      <div
        v-for="a in list"
        :key="a.appid"
        @click="selected = a.appid"
        style="padding:10px 12px;border-radius:0;border-left:2px solid transparent;cursor:pointer;margin-bottom:4px"
        :style="{ background: selected === a.appid ? 'var(--sig-soft)' : 'transparent', borderLeftColor: selected === a.appid ? 'var(--sig)' : 'transparent' }"
      >
        <div style="font-weight:600;font-size:13.5px">{{ a.name }}</div>
        <div class="mono muted" style="font-size:11.5px">{{ a.appid }}</div>
      </div>
    </div>

    <!-- 配置 -->
    <div v-if="form">
      <div class="card">
        <div class="card-head"><h2>基本信息</h2><div class="spacer"></div>
          <button class="btn sm danger" @click="removeApp">删除应用</button>
        </div>
        <div class="row">
          <div class="field grow"><label>应用名称</label><input v-model.trim="form.name" /></div>
          <div class="field"><button class="btn primary" @click="save('name')">保存</button></div>
        </div>
        <dl class="kv" style="margin-top:6px">
          <dt>服务器地址</dt>
          <dd class="mono">{{ baseUrl }} <button class="btn ghost sm" @click="copy(baseUrl)">复制</button></dd>
          <dt>appid</dt>
          <dd class="mono">{{ form.appid }} <button class="btn ghost sm" @click="copy(form.appid)">复制</button></dd>
          <dt>API 密钥</dt>
          <dd class="mono" style="word-break:break-all">
            {{ form.secret }}
            <button class="btn ghost sm" @click="copy(form.secret)">复制</button>
            <button class="btn ghost sm" @click="resetSecret">重置</button>
          </dd>
        </dl>
        <p class="small muted" style="margin-bottom:0">
          敏感接口（加减金币、删用户、发卡密、删文档）需要带 <span class="mono">key</span>，就是上面这串密钥。
        </p>
      </div>

      <div class="card">
        <div class="card-head"><h2>功能开关</h2><div class="spacer"></div>
          <span class="card-sub">关闭时返回 code:'0' 和下面的提示文案</span>
        </div>

        <div class="grid grid-2">
          <div>
            <label class="flex" style="margin-bottom:8px">
              <input type="checkbox" v-model="form.login_enabled" style="width:auto" /> 登录
            </label>
            <div class="field"><label>关闭提示</label><input v-model.trim="form.login_closed_msg" /></div>
          </div>
          <div>
            <label class="flex" style="margin-bottom:8px">
              <input type="checkbox" v-model="form.sign_enabled" style="width:auto" /> 签到
            </label>
            <div class="field"><label>关闭提示</label><input v-model.trim="form.sign_closed_msg" /></div>
            <div class="field"><label>每次签到赠送金币</label><input v-model.number="form.sign_bonus" type="number" min="0" /></div>
            <button class="btn sm primary" @click="save('sign')">保存签到设置</button>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);margin:18px 0" />

        <div class="grid grid-2">
          <div>
            <label class="flex" style="margin-bottom:8px">
              <input type="checkbox" v-model="form.register_enabled" style="width:auto" /> 注册
            </label>
            <div class="field"><label>关闭提示</label><input v-model.trim="form.register_closed_msg" /></div>
            <div class="field"><label>注册赠送金币</label><input v-model.number="form.register_bonus" type="number" min="0" /></div>
            <label class="flex" style="margin-bottom:8px">
              <input type="checkbox" v-model="form.register_vip_only" style="width:auto" /> 仅站长会员可开放注册
            </label>
            <label class="flex" style="margin-bottom:10px">
              <input type="checkbox" v-model="form.app_vip_only" style="width:auto" /> 仅站长会员可使用本应用（登录拦截）
            </label>
            <button class="btn sm primary" @click="save('register')">保存注册设置</button>
          </div>
          <div>
            <label class="flex" style="margin-bottom:8px">
              <input type="checkbox" v-model="form.shop_enabled" style="width:auto" /> 商城
            </label>
            <div class="field"><label>关闭提示</label><input v-model.trim="form.shop_closed_msg" /></div>
            <button class="btn sm primary" @click="save('shop')">保存商城设置</button>
            <button class="btn sm" style="margin-left:8px" @click="save('login')">保存登录设置</button>
            <p class="small muted" style="margin-top:14px">
              注意：「站长会员」和「终端用户会员」是两个概念。这里判断的是站长；终端用户会员由 VIP 商品/卡密产生。
            </p>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>发信配置</h2><div class="spacer"></div>
          <span class="card-sub">站长自己的邮箱，用于注册验证码、找回密码</span>
        </div>
        <div class="row">
          <div class="field grow"><label>发信邮箱</label><input v-model.trim="form.mail_from" placeholder="you@qq.com" /></div>
          <div class="field grow"><label>SMTP 授权码</label><input v-model.trim="form.mail_secret" placeholder="不是登录密码，是邮箱授权码" /></div>
          <div class="field"><button class="btn primary" @click="save('mail')">保存</button></div>
        </div>
        <p class="small muted" style="margin-bottom:0">
          QQ 邮箱填授权码后自动走 smtp.qq.com:465，163 走 smtp.163.com。留空则使用服务端全局 SMTP；两者都没有时验证码只打印在服务端控制台（开发模式）。
        </p>
      </div>
    </div>

    <div v-else class="card"><div class="empty">左侧还没有应用，先新建一个</div></div>

    <div v-if="showCreate" class="modal-mask" @click.self="showCreate = false">
      <div class="modal" style="max-width:420px">
        <div class="modal-head"><span>新建应用</span><div class="spacer"></div>
          <button class="btn ghost sm" @click="showCreate = false">✕</button>
        </div>
        <div class="modal-body">
          <div class="field"><label>应用名称</label><input v-model.trim="newApp.name" placeholder="如：涟雪社区" /></div>
          <div class="field"><label>appid（留空自动生成）</label><input v-model.trim="newApp.appid" placeholder="8 位小写字母数字" /></div>
        </div>
        <div class="modal-foot">
          <button class="btn" @click="showCreate = false">取消</button>
          <button class="btn primary" @click="create">创建</button>
        </div>
      </div>
    </div>
  </div>
</template>
