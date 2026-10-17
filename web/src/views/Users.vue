<script setup>
import { ref, onMounted, computed } from 'vue'
import { post, call, fmtTime, fmtDate } from '../api.js'
import { store } from '../store.js'
import { toast } from '../toast.js'

const rows = ref([])
const total = ref(0)
const page = ref(1)
const limit = 20
const keyword = ref('')
const stats = ref({})
const loading = ref(false)

const appid = computed(() => store.appid)

const modal = ref(null) // { type, user }
const form = ref({})
const detail = ref(null)

async function load() {
  if (!appid.value) return
  loading.value = true
  try {
    const r = await post('/admin/api/user_list', {
      appid: appid.value,
      keyword: keyword.value,
      page: page.value,
      limit,
    })
    if (r.code === '1') {
      rows.value = r.list
      total.value = r.total
      stats.value = r.stats
    }
  } finally {
    loading.value = false
  }
}

function open(type, u) {
  modal.value = { type, user: u }
  form.value = { value: 10, days: 7, pay: 'd', type: 'plus', coinType: 'plus' }
}

async function submit() {
  const u = modal.value.user
  const base = { appid: appid.value, user: u.user }
  let r
  if (modal.value.type === 'coin') {
    r = await call('/admin/api/user_api_coin', { ...base, type: form.value.coinType, value: form.value.value })
  } else if (modal.value.type === 'vip') {
    r = await call('/admin/api/user_vip', { ...base, type: form.value.type, pay: form.value.pay, value: form.value.value })
  } else if (modal.value.type === 'ban') {
    r = await call('/admin/api/user_api_ban', { ...base, days: form.value.days })
  } else if (modal.value.type === 'unban') {
    r = await call('/admin/api/user_api_ban', { ...base, type: 'unban' })
  }
  if (r?.code === '1') {
    modal.value = null
    load()
  }
}

async function removeUser(u) {
  if (!confirm(`确定删除用户「${u.user}」？该用户的流水与订单会一起删除。`)) return
  const r = await call('/admin/api/user_api_delete', { appid: appid.value, user: u.user })
  if (r.code === '1') load()
}

async function showDetail(u) {
  const r = await post('/admin/api/user_query_details', { appid: appid.value, user: u.user })
  if (r.code === '1') detail.value = r
  else toast.error(r.msg)
}

function search() {
  page.value = 1
  load()
}

const pages = computed(() => Math.max(1, Math.ceil(total.value / limit)))
onMounted(load)
</script>

<template>
  <div v-if="!appid" class="card"><div class="empty">请先在「我的应用」创建应用</div></div>

  <template v-else>
    <div class="grid grid-4" style="margin-bottom:16px">
      <div class="stat"><div class="label">总用户</div><div class="value">{{ stats.total ?? 0 }}</div></div>
      <div class="stat"><div class="label">会员</div><div class="value">{{ stats.vip ?? 0 }}</div></div>
      <div class="stat"><div class="label">封禁中</div><div class="value">{{ stats.banned ?? 0 }}</div></div>
      <div class="stat"><div class="label">金币总量</div><div class="value">{{ stats.coin ?? 0 }}</div></div>
    </div>

    <div class="card">
      <div class="card-head">
        <h2>用户列表</h2>
        <div class="spacer"></div>
        <input v-model.trim="keyword" placeholder="账号 / 昵称 / 邮箱" style="width:220px" @keyup.enter="search" />
        <button class="btn" @click="search">搜索</button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>账号</th><th>昵称</th><th>金币</th><th>会员到期</th><th>状态</th><th>注册时间</th><th class="right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in rows" :key="u.id">
              <td class="mono">{{ u.user }}</td>
              <td>{{ u.name }}</td>
              <td>{{ u.coin }}</td>
              <td class="nowrap">{{ u.vip === 'true' ? fmtDate(u.viptime) : '-' }}</td>
              <td>
                <span v-if="u.ban === 'true'" class="badge red">封禁</span>
                <span v-else-if="u.vip === 'true'" class="badge green">会员</span>
                <span v-else class="badge gray">正常</span>
              </td>
              <td class="nowrap muted small">{{ fmtTime(u.join) }}</td>
              <td class="right nowrap">
                <button class="btn ghost sm" @click="showDetail(u)">详情</button>
                <button class="btn ghost sm" @click="open('coin', u)">金币</button>
                <button class="btn ghost sm" @click="open('vip', u)">会员</button>
                <button v-if="u.ban === 'true'" class="btn ghost sm" @click="open('unban', u)">解封</button>
                <button v-else class="btn ghost sm" @click="open('ban', u)">封禁</button>
                <button class="btn ghost sm" style="color:var(--red)" @click="removeUser(u)">删除</button>
              </td>
            </tr>
            <tr v-if="!rows.length"><td colspan="7"><div class="empty">{{ loading ? '加载中…' : '暂无用户' }}</div></td></tr>
          </tbody>
        </table>
      </div>

      <div class="row" style="margin-top:12px;justify-content:flex-end">
        <span class="small muted">共 {{ total }} 条 · 第 {{ page }} / {{ pages }} 页</span>
        <button class="btn sm" :disabled="page <= 1" @click="page--; load()">上一页</button>
        <button class="btn sm" :disabled="page >= pages" @click="page++; load()">下一页</button>
      </div>
    </div>

    <!-- 操作弹窗 -->
    <div v-if="modal" class="modal-mask" @click.self="modal = null">
      <div class="modal">
        <div class="modal-head">
          <span v-if="modal.type === 'coin'">修改金币 · {{ modal.user.user }}</span>
          <span v-else-if="modal.type === 'vip'">修改会员 · {{ modal.user.user }}</span>
          <span v-else-if="modal.type === 'ban'">封禁 · {{ modal.user.user }}</span>
          <span v-else>解封 · {{ modal.user.user }}</span>
          <div class="spacer"></div>
          <button class="btn ghost sm" @click="modal = null">✕</button>
        </div>

        <div class="modal-body">
          <template v-if="modal.type === 'coin'">
            <div class="field">
              <label>操作</label>
              <select v-model="form.coinType">
                <option value="plus">增加金币</option>
                <option value="reduce">扣除金币</option>
              </select>
            </div>
            <div class="field"><label>数量</label><input v-model.number="form.value" type="number" min="1" /></div>
          </template>

          <template v-else-if="modal.type === 'vip'">
            <div class="field">
              <label>操作</label>
              <select v-model="form.type">
                <option value="plus">开通 / 续费</option>
                <option value="reduce">扣除时长</option>
              </select>
            </div>
            <div class="field">
              <label>单位</label>
              <select v-model="form.pay">
                <option value="d">天</option><option value="h">小时</option><option value="m">月(30天)</option><option value="y">年(365天)</option>
              </select>
            </div>
            <div class="field"><label>数量</label><input v-model.number="form.value" type="number" min="1" /></div>
            <p class="small muted">续费在「现有到期时间」上累加，不损失剩余天数。</p>
          </template>

          <template v-else-if="modal.type === 'ban'">
            <div class="field"><label>封禁天数</label><input v-model.number="form.days" type="number" min="1" /></div>
            <p class="small muted">封禁后登录返回 code:'-2' 与解封时间戳。</p>
          </template>

          <template v-else>
            <p>确定解除该用户的封禁？</p>
          </template>
        </div>

        <div class="modal-foot">
          <button class="btn" @click="modal = null">取消</button>
          <button class="btn primary" @click="submit">确定</button>
        </div>
      </div>
    </div>

    <!-- 详情弹窗 -->
    <div v-if="detail" class="modal-mask" @click.self="detail = null">
      <div class="modal" style="max-width:640px">
        <div class="modal-head">
          <span>用户详情 · {{ detail.user.user }}</span>
          <div class="spacer"></div>
          <button class="btn ghost sm" @click="detail = null">✕</button>
        </div>
        <div class="modal-body">
          <dl class="kv">
            <dt>昵称</dt><dd>{{ detail.user.name }}</dd>
            <dt>金币</dt><dd>{{ detail.user.coin }}</dd>
            <dt>会员</dt><dd>{{ detail.user.vip === 'true' ? '是，到期 ' + fmtTime(detail.user.viptime) : '否' }}</dd>
            <dt>QQ / 邮箱</dt><dd>{{ detail.user.QQ || '-' }} / {{ detail.user.email || '-' }}</dd>
            <dt>签名</dt><dd>{{ detail.user.autograph || '-' }}</dd>
            <dt>注册时间</dt><dd>{{ fmtTime(detail.user.join) }}</dd>
          </dl>

          <h3 style="font-size:13.5px;margin:18px 0 8px">最近金币流水</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>时间</th><th>变动</th><th>余额</th><th>类型</th><th>备注</th></tr></thead>
              <tbody>
                <tr v-for="c in detail.coins" :key="c.id">
                  <td class="small nowrap">{{ fmtTime(c.time) }}</td>
                  <td :style="{ color: c.delta >= 0 ? 'var(--green)' : 'var(--red)' }">{{ c.delta > 0 ? '+' : '' }}{{ c.delta }}</td>
                  <td>{{ c.balance }}</td>
                  <td class="small">{{ c.type }}</td>
                  <td class="small muted">{{ c.memo }}</td>
                </tr>
                <tr v-if="!detail.coins.length"><td colspan="5"><div class="empty">暂无流水</div></td></tr>
              </tbody>
            </table>
          </div>

          <h3 style="font-size:13.5px;margin:18px 0 8px">最近订单</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>时间</th><th>商品</th><th>支付</th><th>交付</th></tr></thead>
              <tbody>
                <tr v-for="o in detail.orders" :key="o.id">
                  <td class="small nowrap">{{ fmtTime(o.time) }}</td>
                  <td>{{ o.name }}</td>
                  <td>{{ o.paid }}</td>
                  <td class="small muted">{{ o.delivered }}</td>
                </tr>
                <tr v-if="!detail.orders.length"><td colspan="4"><div class="empty">暂无订单</div></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </template>
</template>
