<script setup>
import { ref, onMounted, computed } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store } from '../store.js'
import { toast } from '../toast.js'

const stats = ref(null)
const details = ref([])
const notice = ref('')
const notices = ref([])

const appid = computed(() => store.appid)

async function load() {
  if (!appid.value) return
  const r = await post('/admin/api/statistics_obtain', { appid: appid.value })
  if (r.code === '1') stats.value = r

  const d = await post('/admin/api/statistics_details', { appid: appid.value, type: 'daystart' })
  if (d.code === '1') details.value = d.list

  const n = await post('/admin/api/notice_list', { appid: appid.value })
  if (n.code === '1') notices.value = n.list
}

async function publish() {
  if (!notice.value.trim()) return toast.error('公告内容不能为空')
  const r = await call('/admin/api/notice_release', { appid: appid.value, content: notice.value })
  if (r.code === '1') {
    notice.value = ''
    load()
  }
}

const maxBar = computed(() => Math.max(1, ...details.value.map((d) => d.data)))

onMounted(load)
</script>

<template>
  <div v-if="!appid" class="card">
    <div class="empty">
      还没有应用。<router-link to="/apps">去创建一个应用</router-link>后即可接入你的 App。
    </div>
  </div>

  <template v-else>
    <div class="grid grid-4">
      <div class="stat">
        <div class="label">终端用户</div>
        <div class="value">{{ stats?.user ?? '-' }}</div>
        <div class="hint">累计注册</div>
      </div>
      <div class="stat">
        <div class="label">今日启动</div>
        <div class="value">{{ stats?.daystart ?? '-' }}</div>
        <div class="hint">本月 {{ stats?.monthstart ?? 0 }} / 累计 {{ stats?.up ?? 0 }}</div>
      </div>
      <div class="stat">
        <div class="label">今日注册</div>
        <div class="value">{{ stats?.dayregister ?? '-' }}</div>
        <div class="hint">本月 {{ stats?.monthlyregistration ?? 0 }}</div>
      </div>
      <div class="stat">
        <div class="label">今日签到</div>
        <div class="value">{{ stats?.sign ?? '-' }}</div>
        <div class="hint">待处理反馈 {{ stats?.feedback_pending ?? 0 }}</div>
      </div>
    </div>

    <div class="grid grid-2" style="margin-top:16px">
      <div class="card">
        <div class="card-head">
          <h2>近 30 天启动</h2>
          <div class="spacer"></div>
          <span class="card-sub">按本地时区归日</span>
        </div>
        <div class="bars" v-if="details.length">
          <div
            v-for="d in details.slice(-30)"
            :key="d.time"
            class="bar"
            :style="{ height: Math.max(3, (d.data / maxBar) * 120) + 'px' }"
            :title="`${d.time}：${d.data}`"
          ></div>
        </div>
        <div class="empty" v-else>暂无数据（App 调用 statistics_add 后产生）</div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2>发布公告</h2>
          <div class="spacer"></div>
          <span class="card-sub">App 首页弹窗读取最新一条</span>
        </div>
        <textarea v-model="notice" placeholder="输入公告内容…"></textarea>
        <div class="row" style="margin-top:10px">
          <button class="btn primary" @click="publish">发布</button>
        </div>

        <div style="margin-top:16px">
          <div class="small muted" style="margin-bottom:6px">最近公告</div>
          <div v-if="!notices.length" class="small muted">暂无</div>
          <div v-for="n in notices.slice(0, 4)" :key="n.id" class="small" style="padding:8px 0;border-bottom:1px solid var(--line-3)">
            <div style="white-space:pre-wrap">{{ n.content }}</div>
            <div class="muted" style="font-size:11.5px;margin-top:2px">{{ fmtTime(n.time) }}</div>
          </div>
        </div>
      </div>
    </div>
  </template>
</template>
