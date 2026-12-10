<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store } from '../store.js'
import { pstore } from '../pstore.js'
import { toast } from '../toast.js'

/**
 * 站长社区
 *
 * 一片全平台共用的广场，和「应用内社区」是两回事：
 *   应用内社区  → 站长自己 App 的终端用户在里面聊，数据按 app_id 隔离
 *   站长社区    → 只有站长能进，跨应用，聊产品、技术、增长、平台规则
 *
 * 同一个组件被两套后台复用，靠 platform 参数区分：
 *   platform=false 走站长令牌；platform=true 走平台令牌，并多出审核区。
 */

const props = defineProps({ platform: { type: Boolean, default: false } })
const apiBase = props.platform ? '/platform/api' : '/admin/api'
const me = computed(() => (props.platform ? pstore.admin : store.admin))

/* 作者头像：绑定过 QQ 用腾讯 qlogo，未绑定退化成用户名首字符 */
const qqAvatar = (qq) => 'https://q1.qlogo.cn/g?b=qq&nk=' + qq + '&s=100'
const initial = (name) => String(name || '?').trim().slice(0, 1).toUpperCase() || '?'

/* ---------------- 板块 ---------------- */
const boards = ref([])
const activeBoard = ref('')

async function loadBoards() {
  const r = await post(`${apiBase}/square_boards`, {})
  if (r.code === '1') boards.value = r.list
}

/* ---------------- 列表 ---------------- */
const posts = ref([])
const total = ref(0)
const loading = ref(false)
const q = reactive({ keyword: '', sort: 'active', page: 1, size: 20 })
const pages = computed(() => Math.max(1, Math.ceil(total.value / q.size)))

async function loadPosts() {
  loading.value = true
  const r = await post(`${apiBase}/square_posts`, {
    board_id: activeBoard.value,
    keyword: q.keyword,
    sort: q.sort,
    page: q.page,
    size: q.size,
  })
  loading.value = false
  if (r.code === '1') {
    posts.value = r.list
    total.value = r.total
  } else toast.error(r.msg)
}

function pickBoard(id) {
  activeBoard.value = id
  q.page = 1
  loadPosts()
}

/* ---------------- 发帖 ---------------- */
const composing = ref(false)
const cform = reactive({ board_id: '', title: '', content: '' })

function openCompose() {
  cform.board_id = activeBoard.value || boards.value[0]?.id || ''
  cform.title = ''
  cform.content = ''
  composing.value = true
}

async function submitPost() {
  if (!cform.title.trim()) return toast.error('标题不能为空')
  if (!cform.content.trim()) return toast.error('正文不能为空')
  const r = await call(`${apiBase}/square_create`, { ...cform })
  if (r.code === '1') {
    composing.value = false
    q.page = 1
    loadPosts()
    loadBoards()
  }
}

/* ---------------- 详情 ---------------- */
const detail = ref(null)
const replyText = ref('')
const replyTo = ref(null)

async function openPost(p) {
  const r = await post(`${apiBase}/square_post`, { id: p.id })
  if (r.code !== '1') return toast.error(r.msg)
  detail.value = r
  replyText.value = ''
  replyTo.value = null
}

async function sendReply() {
  if (!replyText.value.trim()) return toast.error('回复内容不能为空')
  const r = await call(`${apiBase}/square_reply`, {
    post_id: detail.value.post.id,
    parent_id: replyTo.value?.id || '',
    content: replyText.value,
  })
  if (r.code === '1') {
    replyText.value = ''
    replyTo.value = null
    const again = await post(`${apiBase}/square_post`, { id: detail.value.post.id })
    if (again.code === '1') detail.value = again
    loadPosts()
  }
}

async function toggleLike(target, type = 'post') {
  const r = await post(`${apiBase}/square_like`, { type, id: target.id })
  if (r.code !== '1') return toast.error(r.msg)
  const liked = r.liked === 'true'
  if (type === 'post') {
    detail.value.liked = liked
    detail.value.post.likes = r.likes
    const row = posts.value.find((x) => x.id === target.id)
    if (row) row.likes = r.likes
  } else {
    const row = detail.value.replies.find((x) => x.id === target.id)
    if (row) row.liked = liked
  }
}

async function removePost(p) {
  if (!confirm('删除这篇帖子？删除后对所有人不可见。')) return
  const r = await call(`${apiBase}/square_delete`, { id: p.id })
  if (r.code === '1') {
    detail.value = null
    loadPosts()
  }
}

/* ---------------- 平台审核动作 ---------------- */
async function flag(p, field, on) {
  const r = await call('/platform/api/square_flag', { id: p.id, [field]: on ? 1 : 0 })
  if (r.code === '1') {
    p[field] = on ? 'true' : 'false'
    if (detail.value?.post?.id === p.id) detail.value.post[field] = on ? 'true' : 'false'
    loadPosts()
  }
}

/* ---------------- 板块管理（平台） ---------------- */
const boardPanel = ref(false)
const bform = ref(null)

function newBoard() {
  bform.value = { id: '', name: '', intro: '', icon: '💬', sort: 100, status: 'open' }
}

async function saveBoard() {
  const f = bform.value
  if (!f.name.trim()) return toast.error('板块名不能为空')
  const r = await call('/platform/api/square_board_save', { ...f })
  if (r.code === '1') {
    bform.value = null
    loadBoards()
    loadPosts()
  }
}

async function removeBoard(b) {
  if (!confirm(`删除板块「${b.name}」？板块里不能有帖子。`)) return
  const r = await call('/platform/api/square_board_delete', { id: b.id })
  if (r.code === '1') {
    if (activeBoard.value === b.id) activeBoard.value = ''
    loadBoards()
  }
}

onMounted(async () => {
  await loadBoards()
  await loadPosts()
})
</script>

<template>
  <div class="sq-wrap">
    <!-- 左：板块 + 我的 -->
    <aside class="sq-side">
      <div class="card sq-card">
        <div class="sq-side-head">
          <span>板块</span>
          <button v-if="platform" class="btn ghost sm" @click="boardPanel = !boardPanel">管理</button>
        </div>
        <button class="sq-board" :class="{ on: !activeBoard }" @click="pickBoard('')">
          <span class="ic">◎</span><span class="nm">全部讨论</span>
        </button>
        <button v-for="b in boards" :key="b.id" class="sq-board" :class="{ on: activeBoard === b.id }" @click="pickBoard(b.id)">
          <span class="ic">{{ b.icon || '#' }}</span>
          <span class="nm">{{ b.name }}</span>
          <span class="ct">{{ b.posts }}</span>
        </button>
        <div v-if="!boards.length" class="small muted" style="padding: 10px">还没有板块</div>
      </div>

      <div v-if="boardPanel" class="card sq-card">
        <div class="sq-side-head">
          <span>板块管理</span>
          <button class="btn ghost sm" @click="newBoard">+ 新建</button>
        </div>

        <div v-if="bform" class="bform">
          <input v-model="bform.name" placeholder="板块名" />
          <input v-model="bform.intro" placeholder="一句话介绍" />
          <div class="row">
            <input v-model="bform.icon" placeholder="图标" style="width: 60px" />
            <input v-model.number="bform.sort" type="number" placeholder="排序" style="width: 80px" />
            <select v-model="bform.status" style="width: 100px">
              <option value="open">开放</option>
              <option value="locked">锁定</option>
            </select>
          </div>
          <div class="row">
            <button class="btn sm primary" @click="saveBoard">保存</button>
            <button class="btn sm" @click="bform = null">取消</button>
          </div>
        </div>

        <div v-for="b in boards" :key="b.id" class="brow">
          <span class="nm">{{ b.icon }} {{ b.name }}</span>
          <span v-if="b.status === 'locked'" class="badge gray">锁</span>
          <span class="spacer"></span>
          <button class="btn ghost sm" @click="bform = { ...b }">改</button>
          <button class="btn ghost sm danger" @click="removeBoard(b)">删</button>
        </div>
      </div>

      <div class="card sq-card sq-guide">
        <div class="sq-side-head"><span>这里是什么</span></div>
        <p>站长之间的公共讨论区，跨应用可见。适合聊：</p>
        <ul>
          <li>接口对接与部署踩坑</li>
          <li>拉新、留存、定价经验</li>
          <li>平台规则与版本变化</li>
        </ul>
        <p class="small muted">你 App 里给终端用户用的社区不在这里，去「社区管理」。</p>
      </div>
    </aside>

    <!-- 右：帖子流 -->
    <section class="sq-main">
      <div class="card sq-toolbar">
        <div class="row" style="align-items: center">
          <input v-model="q.keyword" placeholder="搜索标题 / 正文 / 作者" style="width: 240px" @keyup.enter="((q.page = 1), loadPosts())" />
          <select v-model="q.sort" style="width: 130px" @change="((q.page = 1), loadPosts())">
            <option value="active">最近回复</option>
            <option value="new">最新发布</option>
            <option value="hot">最多点赞</option>
          </select>
          <button class="btn sm" @click="((q.page = 1), loadPosts())">搜索</button>
          <span class="spacer" style="flex: 1"></span>
          <button class="btn primary" @click="openCompose">＋ 发帖</button>
        </div>
      </div>

      <div v-if="loading" class="card empty">加载中…</div>
      <div v-else-if="!posts.length" class="card empty">这个板块还没有帖子，来发第一条吧</div>

      <div v-for="p in posts" :key="p.id" class="card sq-post" @click="openPost(p)">
        <div class="sp-top">
          <span v-if="p.pinned === 'true'" class="pill pin">置顶</span>
          <span v-if="p.spotlight === 'true'" class="pill star">精华</span>
          <span v-if="p.locked === 'true'" class="pill lock">已锁定</span>
          <h3>{{ p.title }}</h3>
        </div>
        <p class="sp-ex">{{ p.excerpt }}</p>
        <div class="sp-foot">
          <span class="pill board">{{ p.board }}</span>
          <span class="who" :class="p.role">
            <img v-if="p.qq" class="sq-av" :src="qqAvatar(p.qq)" alt="" />
            <i v-else class="sq-av sq-av-txt">{{ initial(p.author) }}</i>
            {{ p.author }}
            <em v-if="p.role === 'platform'">平台</em>
            <em v-else-if="p.role === 'admin'">官方</em>
          </span>
          <span class="muted small">·</span>
          <span class="small muted">{{ fmtTime(p.last_reply).slice(5, 16) }}</span>
          <span class="spacer"></span>
          <span class="metric">👁 {{ p.views }}</span>
          <span class="metric">❤ {{ p.likes }}</span>
          <span class="metric">💬 {{ p.replies }}</span>

          <template v-if="platform">
            <button class="btn ghost sm" @click.stop="flag(p, 'pinned', p.pinned !== 'true')">{{ p.pinned === 'true' ? '取消置顶' : '置顶' }}</button>
            <button class="btn ghost sm" @click.stop="flag(p, 'spotlight', p.spotlight !== 'true')">{{ p.spotlight === 'true' ? '取消精华' : '精华' }}</button>
            <button class="btn ghost sm" @click.stop="flag(p, 'locked', p.locked !== 'true')">{{ p.locked === 'true' ? '解锁' : '锁定' }}</button>
            <button class="btn ghost sm danger" @click.stop="removePost(p)">删除</button>
          </template>
        </div>
      </div>

      <div v-if="pages > 1" class="pager">
        <button class="btn sm" :disabled="q.page <= 1" @click="((q.page--), loadPosts())">上一页</button>
        <span class="small muted">{{ q.page }} / {{ pages }}</span>
        <button class="btn sm" :disabled="q.page >= pages" @click="((q.page++), loadPosts())">下一页</button>
      </div>
    </section>
  </div>

  <!-- 发帖 -->
  <div v-if="composing" class="modal-mask" @click.self="composing = false">
    <div class="modal" style="max-width: 640px">
      <div class="modal-head">发布新帖</div>
      <div class="modal-body">
        <div class="field">
          <label>板块</label>
          <select v-model="cform.board_id">
            <option v-for="b in boards" :key="b.id" :value="b.id">{{ b.icon }} {{ b.name }}</option>
          </select>
        </div>
        <div class="field"><label>标题</label><input v-model="cform.title" placeholder="一句话说清问题或观点" maxlength="160" /></div>
        <div class="field">
          <label>正文</label>
          <textarea v-model="cform.content" rows="9" placeholder="说清楚背景、你试过什么、卡在哪里…"></textarea>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="composing = false">取消</button>
        <button class="btn primary" @click="submitPost">发布</button>
      </div>
    </div>
  </div>

  <!-- 详情 -->
  <div v-if="detail" class="modal-mask" @click.self="detail = null">
    <div class="modal" style="max-width: 760px">
      <div class="modal-head">
        <span>帖子详情</span>
        <span class="spacer"></span>
        <button class="btn ghost sm" @click="detail = null">关闭</button>
      </div>
      <div class="modal-body">
        <h2 class="dp-title">
          <span v-if="detail.post.pinned === 'true'" class="pill pin">置顶</span>
          <span v-if="detail.post.spotlight === 'true'" class="pill star">精华</span>
          {{ detail.post.title }}
        </h2>
        <div class="dp-meta">
          <span class="who" :class="detail.post.role">
            <img v-if="detail.post.qq" class="sq-av" :src="qqAvatar(detail.post.qq)" alt="" />
            <i v-else class="sq-av sq-av-txt">{{ initial(detail.post.author) }}</i>
            {{ detail.post.author }}
            <em v-if="detail.post.role === 'platform'">平台</em>
          </span>
          <span class="small muted">· {{ detail.post.board }} · {{ fmtTime(detail.post.time) }}</span>
        </div>
        <div class="dp-body">{{ detail.post.content }}</div>

        <div class="dp-acts">
          <button class="btn sm" :class="{ primary: detail.liked }" @click="toggleLike(detail.post)">
            {{ detail.liked ? '❤ 已赞' : '♡ 点赞' }} {{ detail.post.likes }}
          </button>
          <button v-if="detail.post.mine || platform" class="btn sm danger" @click="removePost(detail.post)">删除帖子</button>
        </div>

        <div class="dp-replies">
          <div class="dp-rtitle">回复 {{ detail.replies.length }}</div>
          <div v-if="!detail.replies.length" class="empty" style="padding: 18px 0">还没有回复</div>
          <div v-for="r in detail.replies" :key="r.id" class="reply" :class="{ child: !!r.parent_id }">
            <div class="rp-head">
              <span class="who" :class="r.role">
                <img v-if="r.qq" class="sq-av sm" :src="qqAvatar(r.qq)" alt="" />
                <i v-else class="sq-av sm sq-av-txt">{{ initial(r.author) }}</i>
                {{ r.author }}
                <em v-if="r.role === 'platform'">平台</em>
              </span>
              <span class="small muted">{{ fmtTime(r.time) }}</span>
              <span class="spacer"></span>
              <button class="btn ghost sm" @click="toggleLike(r, 'reply')">{{ r.liked ? '❤' : '♡' }}</button>
              <button class="btn ghost sm" @click="replyTo = r">回复</button>
            </div>
            <div class="rp-body">{{ r.content }}</div>
          </div>
        </div>

        <div v-if="detail.post.locked === 'true'" class="locked-tip">该帖已锁定，仅平台可以继续回复。</div>
        <template v-else>
          <div v-if="replyTo" class="reply-to">
            回复 <b>{{ replyTo.author }}</b>
            <button class="btn ghost sm" @click="replyTo = null">取消</button>
          </div>
          <div class="field">
            <textarea v-model="replyText" rows="3" placeholder="写下你的看法…"></textarea>
          </div>
        </template>
      </div>
      <div class="modal-foot">
        <button class="btn" @click="detail = null">关闭</button>
        <button v-if="detail.post.locked !== 'true'" class="btn primary" @click="sendReply">发表回复</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sq-wrap { display: grid; grid-template-columns: 236px minmax(0, 1fr); gap: 16px; align-items: start; }
@media (max-width: 980px) { .sq-wrap { grid-template-columns: 1fr; } }

.sq-side { display: flex; flex-direction: column; gap: 12px; position: sticky; top: 78px; }
.sq-card { padding: 12px 12px 10px; }
.sq-side-head { display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; color: var(--muted); font-weight: 600; padding: 2px 4px 8px; }

.sq-board {
  width: 100%; display: flex; align-items: center; gap: 8px; text-align: left;
  border: none; background: transparent; padding: 8px 10px; border-radius: 0;
  cursor: pointer; font: inherit; font-size: 13.5px; color: var(--text);
}
.sq-board:hover { background: var(--paper-3); }
.sq-board.on { background: var(--sig-soft); color: var(--sig); border-left: 2px solid var(--sig); font-weight: 600; }
.sq-board .ic { width: 18px; text-align: center; }
.sq-board .nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sq-board .ct { font-size: 12px; color: var(--faint); }

.bform { display: flex; flex-direction: column; gap: 8px; padding: 6px 2px 10px; border-bottom: 1px dashed var(--line-3); margin-bottom: 6px; }
.bform input, .bform select { padding: 6px 9px; font-size: 12.5px; }
.brow { display: flex; align-items: center; gap: 6px; padding: 6px 4px; font-size: 13px; border-bottom: 1px dashed var(--line-3); }
.brow .spacer { flex: 1; }

.sq-guide p { margin: 0 0 8px; font-size: 12.5px; color: var(--muted); }
.sq-guide ul { margin: 0 0 8px; padding-left: 18px; font-size: 12.5px; color: var(--muted); }
.sq-guide li { margin-bottom: 3px; }

.sq-main { display: flex; flex-direction: column; gap: 12px; }
.sq-toolbar { padding: 12px 14px; }

.sq-post { padding: 15px 18px; cursor: pointer; transition: border-color 0.15s, box-shadow 0.15s; }
.sq-post:hover { border-color: var(--sig-line); box-shadow: inset 3px 0 0 var(--sig); }
.sp-top { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.sp-top h3 { margin: 0; font-size: 15px; font-weight: 600; }
.sp-ex { margin: 7px 0 10px; color: var(--muted); font-size: 13px; line-height: 1.65; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.sp-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; }
.sp-foot .spacer { flex: 1; }
.metric { color: var(--faint); font-size: 12.5px; }

.pill { font-size: 10px; padding: 0 5px; border: 1px solid var(--line); line-height: 15px; font-family: var(--mono); letter-spacing: 0.08em; }
.pill.pin { border-color: rgba(165,31,31,0.4); color: var(--bad); }
.pill.star { border-color: rgba(138,90,0,0.4); color: var(--warn); }
.pill.lock { color: var(--muted); }
.pill.board { border-color: var(--sig-line); color: var(--sig); }

.who { font-weight: 600; display: inline-flex; align-items: center; gap: 6px; }
.sq-av { width: 22px; height: 22px; border-radius: 50%; object-fit: cover; flex: 0 0 auto; }
.sq-av.sm { width: 19px; height: 19px; }
.sq-av-txt { display: inline-flex; align-items: center; justify-content: center; background: #182042; color: #2bd9a6; font-size: 12px; font-weight: 700; font-style: normal; }
.sq-av.sm.sq-av-txt { font-size: 11px; }
.who.platform { color: var(--vi); }
.who.admin { color: var(--ok); }
.who em { font-style: normal; font-size: 10px; padding: 0 5px; border-radius: 0; border: 1px solid var(--vi); color: var(--vi); margin-left: 4px; font-weight: 600; font-family: var(--mono); letter-spacing: 0.06em; line-height: 15px; }
.who.admin em { background: rgba(47,107,63,0.1); color: var(--ok); }

.pager { display: flex; align-items: center; gap: 12px; justify-content: flex-end; }

.dp-title { font-size: 18px; margin: 0 0 8px; display: flex; align-items: center; gap: 8px; }
.dp-meta { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; }
.dp-body { white-space: pre-wrap; font-size: 14px; line-height: 1.8; padding: 14px 0 6px; border-top: 1px solid var(--line-3); border-bottom: 1px solid var(--line-3); }
.dp-acts { display: flex; gap: 8px; padding: 12px 0; }
.dp-replies { border-top: 1px dashed var(--line-3); padding-top: 12px; margin-top: 4px; }
.dp-rtitle { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 8px; }
.reply { padding: 10px 0; border-bottom: 1px dashed var(--line-3); }
.reply.child { margin-left: 22px; border-left: 2px solid var(--sig-soft); padding-left: 12px; }
.rp-head { display: flex; align-items: center; gap: 8px; font-size: 12.5px; }
.rp-head .spacer { flex: 1; }
.rp-body { margin-top: 5px; font-size: 13.5px; line-height: 1.7; white-space: pre-wrap; }
.reply-to { font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.locked-tip { background: var(--paper-3); border: 1px dashed var(--line-2); border-radius: 0; padding: 10px 12px; font-size: 12.5px; color: var(--muted); }
</style>
