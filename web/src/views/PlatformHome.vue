<script setup>
import { ref, computed, onMounted } from 'vue'
import { post, fmtTime } from '../api.js'

/**
 * 平台概览
 *
 * 一屏看清：有多少站长、多少应用、多少终端用户、钱和内容有多少，
 * 以及近两周的注册趋势、应用最多的站长、最近入驻的站长/应用。
 */

const loading = ref(true)
const data = ref(null)

async function load() {
  loading.value = true
  const r = await post('/platform/api/overview', {})
  if (r.code === '1') data.value = r
  loading.value = false
}

onMounted(load)

const s = computed(() => data.value?.stats || {})
const trend = computed(() => data.value?.trend || { days: [], bosses: [], users: [] })
const maxTrend = computed(() => Math.max(1, ...trend.value.bosses, ...trend.value.users))
const maxApps = computed(() => Math.max(1, ...(data.value?.top_boss || []).map((b) => b.apps)))

const cards = computed(() => [
  { label: '站长总数', value: s.value.bosses, hint: `今日新增 ${s.value.bosses_today || 0}`, tone: 'indigo' },
  { label: '平台应用', value: s.value.apps, hint: s.value.apps_frozen ? `${s.value.apps_frozen} 个被冻结` : '全部正常', tone: s.value.apps_frozen ? 'amber' : 'green' },
  { label: '终端用户', value: s.value.users, hint: `今日新增 ${s.value.users_today || 0}`, tone: 'indigo' },
  { label: '累计流水', value: '¥' + Number(s.value.revenue || 0).toFixed(2), hint: '已支付订单', tone: 'green' },
])

const frozenWarn = computed(() => Number(s.value.bosses_frozen || 0) > 0 || Number(s.value.apps_frozen || 0) > 0)
</script>

<template>
  <div v-if="loading" class="empty">加载中…</div>

  <div v-else-if="data">
    <div class="grid grid-4">
      <div v-for="c in cards" :key="c.label" class="stat plat-stat">
        <div class="label">{{ c.label }}</div>
        <div class="value">{{ c.value }}</div>
        <div class="hint" :class="c.tone">{{ c.hint }}</div>
      </div>
    </div>

    <div v-if="frozenWarn" class="alert-row">
      <b>需要注意</b>
      <span>
        有 <b>{{ s.bosses_frozen || 0 }}</b> 个站长账号被禁用，
        <b>{{ s.apps_frozen || 0 }}</b> 个应用被冻结（终端用户访问会被拒绝）。
      </span>
      <a href="#/platform/bosses">去处理 →</a>
    </div>

    <div class="grid grid-2" style="margin-top: 16px; align-items: start">
      <div class="card">
        <div class="card-head">
          <h2>近 14 天新增</h2>
          <span class="spacer"></span>
          <span class="legend"><i class="dot a"></i>站长</span>
          <span class="legend"><i class="dot b"></i>终端用户</span>
        </div>
        <div class="dual-chart">
          <div v-for="(d, i) in trend.days" :key="d" class="col">
            <div class="pairs">
              <div class="bar a" :style="{ height: Math.max(2, (trend.bosses[i] / maxTrend) * 110) + 'px' }" :title="`站长 ${trend.bosses[i]}`"></div>
              <div class="bar b" :style="{ height: Math.max(2, (trend.users[i] / maxTrend) * 110) + 'px' }" :title="`用户 ${trend.users[i]}`"></div>
            </div>
            <span>{{ d }}</span>
          </div>
        </div>
        <div class="small muted" style="margin-top: 10px">终端用户量级通常远高于站长，同轴对比只看走势</div>
      </div>

      <div class="card">
        <div class="card-head"><h2>应用最多的站长</h2></div>
        <div v-if="!data.top_boss.length" class="empty">还没有站长</div>
        <div v-for="b in data.top_boss" :key="b.id" class="rank-row">
          <span class="name">{{ b.username }}</span>
          <span v-if="b.status !== 'active'" class="badge red">禁用</span>
          <span class="rank-bar"><i :style="{ width: (b.apps / maxApps) * 100 + '%' }"></i></span>
          <span class="num">{{ b.apps }}</span>
        </div>
      </div>
    </div>

    <div class="grid grid-2" style="margin-top: 16px; align-items: start">
      <div class="card">
        <div class="card-head">
          <h2>最新入驻站长</h2>
          <span class="spacer"></span>
          <a class="small" href="#/platform/bosses">全部 →</a>
        </div>
        <div v-if="!data.latest_boss.length" class="empty">暂无</div>
        <div v-for="b in data.latest_boss" :key="b.id" class="feed-row">
          <span class="avatar">{{ (b.username || '?').slice(0, 1).toUpperCase() }}</span>
          <div class="feed-main">
            <div><b>{{ b.username }}</b> <span v-if="b.status !== 'active'" class="badge red">禁用</span></div>
            <div class="small muted">{{ b.email || '未填邮箱' }}</div>
          </div>
          <span class="small muted nowrap">{{ fmtTime(b.time).slice(5, 16) }}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2>最新应用</h2>
          <span class="spacer"></span>
          <a class="small" href="#/platform/apps">全部 →</a>
        </div>
        <div v-if="!data.latest_apps.length" class="empty">暂无</div>
        <div v-for="x in data.latest_apps" :key="x.id" class="feed-row">
          <span class="avatar app">⌗</span>
          <div class="feed-main">
            <div>
              <b>{{ x.name || '未命名应用' }}</b>
              <span v-if="x.status === 'frozen'" class="badge amber">冻结</span>
            </div>
            <div class="small muted mono">{{ x.appid }}</div>
          </div>
          <span class="small muted nowrap">{{ fmtTime(x.time).slice(5, 16) }}</span>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top: 16px">
      <div class="card-head"><h2>内容与互动</h2></div>
      <div class="mini-stats">
        <div><span>金币累计发放</span><b>{{ s.coins || 0 }}</b></div>
        <div><span>用户反馈</span><b>{{ s.feedbacks || 0 }}</b></div>
        <div><span>社区帖子</span><b>{{ s.posts || 0 }}</b></div>
        <div><span>被冻结应用</span><b>{{ s.apps_frozen || 0 }}</b></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.plat-stat .hint.indigo { color: var(--sig); }
.plat-stat .hint.green { color: var(--ok); }
.plat-stat .hint.amber { color: var(--warn); }

.alert-row {
  margin-top: 16px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  background: rgba(138,90,0,0.07); border: 1px solid rgba(138,90,0,0.35); color: var(--warn);
  border-radius: 0; padding: 12px 16px; font-size: 13.5px;
}
.alert-row a { color: var(--warn); font-weight: 600; }

.legend { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--muted); }
.legend .dot { width: 7px; height: 7px; border-radius: 0; display: inline-block; }
.legend .dot.a { background: var(--sig); }
.legend .dot.b { background: var(--faint); }

.dual-chart { display: flex; align-items: flex-end; gap: 4px; height: 150px; }
.dual-chart .col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; height: 100%; }
.dual-chart .pairs { display: flex; align-items: flex-end; gap: 2px; height: 118px; }
.dual-chart .bar { width: 6px; border-radius: 0; transition: height 0.3s; }
.dual-chart .bar.a { background: var(--sig); }
.dual-chart .bar.b { background: var(--sig-line); }
.dual-chart span { font-size: 10px; color: var(--faint); white-space: nowrap; transform: scale(0.92); }

.rank-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; font-size: 13.5px; }
.rank-row .name { width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rank-bar { flex: 1; height: 7px; background: var(--line-2); border-radius: 0; overflow: hidden; }
.rank-bar i { display: block; height: 100%; background: var(--sig); border-radius: 0; }
.rank-row .num { width: 28px; text-align: right; color: var(--muted); font-variant-numeric: tabular-nums; }

.feed-row { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px dashed var(--line-3); }
.feed-row:last-child { border-bottom: none; }
.feed-row .avatar {
  width: 30px; height: 30px; border-radius: 0; flex: 0 0 30px; display: grid; place-items: center;
  background: var(--sig-soft); color: var(--sig); font-weight: 700; font-size: 13px;
}
.feed-row .avatar.app { background: rgba(75,63,143,0.06); color: var(--vi); }
.feed-row .feed-main { flex: 1; min-width: 0; }

.mini-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.mini-stats div { background: var(--paper-2); border: 1px solid var(--line-3); border-radius: 0; padding: 12px 14px; }
.mini-stats span { display: block; color: var(--muted); font-size: 12px; }
.mini-stats b { font-size: 19px; }
@media (max-width: 760px) { .mini-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
