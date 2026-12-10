<script setup>
import { ref, computed, onMounted } from 'vue'
import { post, call, fmtTime } from '../api.js'
import { store } from '../store.js'
import { toast } from '../toast.js'

/**
 * 社区管理
 *
 * 三个标签：
 *   帖子   —— 浏览、置顶、锁定、隐藏、删除、以官方身份发帖
 *   板块   —— 建版、改版、排序、发帖权限、锁定板块
 *   回复   —— 审核，可删
 */

const appid = computed(() => store.appid)

const tab = ref('posts') // posts | boards | replies
const loading = ref(false)

/* ---------------- 概览 ---------------- */
const ov = ref({ boards: 0, posts: 0, replies: 0, hidden: 0, latest: [] })

async function loadOverview() {
  if (!appid.value) return
  const r = await post('/admin/api/forum_overview', { appid: appid.value })
  if (r.code === '1') ov.value = r
}

/* ---------------- 板块 ---------------- */
const boards = ref([])
const boardForm = ref(null) // null | {} 新建 | {...} 编辑

async function loadBoards() {
  if (!appid.value) return
  const r = await post('/admin/api/forum_board_list', { appid: appid.value })
  if (r.code === '1') boards.value = r.list
}

const boardName = computed(() => Object.fromEntries(boards.value.map((b) => [b.id, b.name])))

function newBoard() {
  boardForm.value = { id: '', name: '', intro: '', icon: '💬', sort: 100, post_min_role: 'all', status: 'open' }
}

function editBoard(b) {
  boardForm.value = { ...b }
}

async function saveBoard() {
  const f = boardForm.value
  if (!f.name.trim()) return toast.error('板块名称不能为空')
  const path = f.id ? '/admin/api/forum_board_update' : '/admin/api/forum_board_create'
  const r = await call(path, {
    appid: appid.value,
    id: f.id || undefined,
    name: f.name,
    intro: f.intro,
    icon: f.icon,
    sort: f.sort,
    post_min_role: f.post_min_role,
    status: f.status,
  })
  if (r.code === '1') {
    boardForm.value = null
    await Promise.all([loadBoards(), loadOverview()])
  }
}

async function removeBoard(b) {
  if (!confirm(`删除板块「${b.name}」？该板块下的 ${b.posts} 个帖子会一并删除（软删，可恢复）。`)) return
  const r = await call('/admin/api/forum_board_delete', { appid: appid.value, id: b.id })
  if (r.code === '1') {
    await Promise.all([loadBoards(), loadPosts(), loadOverview()])
  }
}

async function toggleBoardLock(b) {
  const r = await call('/admin/api/forum_board_update', {
    appid: appid.value,
    id: b.id,
    status: b.status === 'open' ? 'locked' : 'open',
  })
  if (r.code === '1') loadBoards()
}

const ROLE_TEXT = { all: '所有人', vip: '仅会员', admin: '仅站长' }

/* ---------------- 帖子 ---------------- */
const posts = ref([])
const total = ref(0)
const page = ref(1)
const size = 20
const filterBoard = ref('')
const filterStatus = ref('')
const keyword = ref('')

async function loadPosts() {
  if (!appid.value) return
  loading.value = true
  try {
    const r = await post('/admin/api/forum_post_list', {
      appid: appid.value,
      page: page.value,
      limit: size,
      board_id: filterBoard.value || undefined,
      status: filterStatus.value || undefined,
      keyword: keyword.value || undefined,
    })
    if (r.code === '1') {
      posts.value = r.list
      total.value = r.total
    }
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  loadPosts()
}

function goPage(n) {
  if (n < 1 || n > Math.ceil(total.value / size)) return
  page.value = n
  loadPosts()
}

async function flagPost(p, patch) {
  const r = await call('/admin/api/forum_post_flag', { appid: appid.value, id: p.id, ...patch })
  if (r.code === '1') await Promise.all([loadPosts(), loadOverview()])
}

async function removePost(p) {
  if (!confirm(`删除帖子「${p.title}」？`)) return
  const r = await call('/admin/api/forum_post_delete', { appid: appid.value, id: p.id })
  if (r.code === '1') await Promise.all([loadPosts(), loadOverview()])
}

/* 详情抽屉 */
const detail = ref(null)
const detailText = ref('')
const replyText = ref('')

async function openDetail(p) {
  const r = await post('/admin/api/forum_post_details', { appid: appid.value, id: p.id })
  if (r.code !== '1') return
  detail.value = r
  detailText.value = ''
}

async function sendReply() {
  if (!replyText.value.trim()) return toast.error('回复内容不能为空')
  const r = await call('/admin/api/forum_reply_create', {
    appid: appid.value,
    post_id: detail.value.post.id,
    content: replyText.value,
  })
  if (r.code === '1') {
    replyText.value = ''
    await openDetail(detail.value.post)
    loadPosts()
  }
}

async function delReply(rep) {
  if (!confirm('删除这条回复？')) return
  const r = await call('/admin/api/forum_reply_delete', { appid: appid.value, id: rep.id })
  if (r.code === '1') {
    await openDetail(detail.value.post)
    loadPosts()
  }
}

/* 官方发帖 */
const composer = ref(null)

function newPost() {
  composer.value = { board_id: boards.value[0]?.id || '', title: '', content: '', pinned: false }
}

async function publish() {
  const c = composer.value
  if (!c.board_id) return toast.error('请先创建一个板块')
  if (!c.title.trim()) return toast.error('标题不能为空')
  if (!c.content.trim()) return toast.error('正文不能为空')
  const r = await call('/admin/api/forum_post_create', {
    appid: appid.value,
    board_id: c.board_id,
    title: c.title,
    content: c.content,
    pinned: c.pinned ? 'true' : 'false',
  })
  if (r.code === '1') {
    composer.value = null
    page.value = 1
    await Promise.all([loadPosts(), loadOverview()])
  }
}

/* ---------------- 回复审核 ---------------- */
const replies = ref([])
const rTotal = ref(0)
const rPage = ref(1)
const rFilter = ref('')

async function loadReplies() {
  if (!appid.value) return
  const r = await post('/admin/api/forum_reply_list', {
    appid: appid.value,
    page: rPage.value,
    limit: 30,
    status: rFilter.value || undefined,
  })
  if (r.code === '1') {
    replies.value = r.list
    rTotal.value = r.total
  }
}

async function delReplyRow(r0) {
  if (!confirm('删除这条回复？')) return
  const r = await call('/admin/api/forum_reply_delete', { appid: appid.value, id: r0.id })
  if (r.code === '1') {
    loadReplies()
    loadOverview()
  }
}

/* ---------------- 初始化 ---------------- */
function switchTab(t) {
  tab.value = t
  if (t === 'posts') loadPosts()
  else if (t === 'boards') loadBoards()
  else loadReplies()
}

onMounted(async () => {
  if (!appid.value) return
  await Promise.all([loadOverview(), loadBoards(), loadPosts()])
})
</script>

<template>
  <div v-if="!appid" class="card"><div class="empty">请先在「我的应用」创建应用</div></div>

  <template v-else>
    <!-- 概览 -->
    <div class="forum-stats">
      <div class="fs-item">
        <div class="fs-n">{{ ov.boards }}</div>
        <div class="fs-t">板块</div>
      </div>
      <div class="fs-item">
        <div class="fs-n">{{ ov.posts }}</div>
        <div class="fs-t">帖子</div>
      </div>
      <div class="fs-item">
        <div class="fs-n">{{ ov.replies }}</div>
        <div class="fs-t">回复</div>
      </div>
      <div class="fs-item" :class="{ hot: ov.hidden > 0 }">
        <div class="fs-n">{{ ov.hidden }}</div>
        <div class="fs-t">已隐藏</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <h2>社区 / COMMUNITY</h2>
        <div class="tabs" style="margin:0 0 0 18px">
          <button :class="{ on: tab === 'posts' }" @click="switchTab('posts')">帖子</button>
          <button :class="{ on: tab === 'boards' }" @click="switchTab('boards')">板块</button>
          <button :class="{ on: tab === 'replies' }" @click="switchTab('replies')">回复</button>
        </div>
        <div class="spacer"></div>
        <button v-if="tab === 'posts'" class="btn sm primary" @click="newPost">官方发帖</button>
        <button v-if="tab === 'boards'" class="btn sm primary" @click="newBoard">新建板块</button>
        <button class="btn sm" @click="switchTab(tab)">刷新</button>
      </div>

      <!-- ============ 帖子 ============ -->
      <template v-if="tab === 'posts'">
        <div class="forum-bar">
          <select v-model="filterBoard" @change="search" style="width: 150px">
            <option value="">全部板块</option>
            <option v-for="b in boards" :key="b.id" :value="b.id">{{ b.name }}</option>
          </select>
          <select v-model="filterStatus" @change="search" style="width: 120px">
            <option value="">全部状态</option>
            <option value="normal">正常</option>
            <option value="hidden">已隐藏</option>
            <option value="deleted">已删除</option>
          </select>
          <input v-model="keyword" placeholder="搜索标题 / 内容 / 作者" style="width: 240px" @keyup.enter="search" />
          <button class="btn sm" @click="search">搜索</button>
          <div class="spacer"></div>
          <span class="small muted">共 {{ total }} 条</span>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th style="width: 46px">置顶</th>
                <th>标题</th>
                <th style="width: 110px">板块</th>
                <th style="width: 100px">作者</th>
                <th style="width: 80px">数据</th>
                <th style="width: 80px">状态</th>
                <th style="width: 140px">时间</th>
                <th class="right" style="width: 250px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in posts" :key="p.id" :class="{ 'row-hidden': p.status !== 'normal' }">
                <td>
                  <span v-if="p.pinned === 'true'" class="pin">📌</span>
                  <span v-else class="muted">-</span>
                </td>
                <td>
                  <a class="forum-title" @click="openDetail(p)">
                    {{ p.title }}
                    <span v-if="p.locked === 'true'" class="badge" style="margin-left: 6px">锁定</span>
                  </a>
                  <div class="small muted ellipsis">{{ p.excerpt }}</div>
                </td>
                <td class="small">{{ p.board || '-' }}</td>
                <td class="small">
                  <span class="mono">{{ p.author }}</span>
                  <span v-if="p.role === 'admin'" class="badge green" style="margin-left: 4px; zoom: 0.85">官方</span>
                </td>
                <td class="small muted mono">{{ p.views }}/{{ p.replies }}/{{ p.likes }}</td>
                <td>
                  <span class="badge" :class="p.status === 'normal' ? 'green' : p.status === 'hidden' ? 'amber' : 'red'">
                    {{ p.status === 'normal' ? '正常' : p.status === 'hidden' ? '已隐藏' : '已删除' }}
                  </span>
                </td>
                <td class="small nowrap muted">{{ fmtTime(p.time) }}</td>
                <td class="right nowrap">
                  <button class="btn ghost sm" @click="openDetail(p)">详情</button>
                  <button class="btn ghost sm" @click="flagPost(p, { pinned: p.pinned === 'true' ? 'false' : 'true' })">
                    {{ p.pinned === 'true' ? '取消置顶' : '置顶' }}
                  </button>
                  <button class="btn ghost sm" @click="flagPost(p, { locked: p.locked === 'true' ? 'false' : 'true' })">
                    {{ p.locked === 'true' ? '解锁' : '锁定' }}
                  </button>
                  <button
                    v-if="p.status === 'normal'"
                    class="btn ghost sm"
                    @click="flagPost(p, { status: 'hidden' })"
                  >
                    隐藏
                  </button>
                  <button v-else class="btn ghost sm" @click="flagPost(p, { status: 'normal' })">恢复</button>
                  <button class="btn ghost sm" style="color: var(--red)" @click="removePost(p)">删除</button>
                </td>
              </tr>
              <tr v-if="!posts.length">
                <td colspan="8">
                  <div class="empty">
                    还没有帖子。<button class="btn sm primary" style="margin-left: 10px" @click="newPost">发第一帖</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="total > size" class="pager">
          <button class="btn sm" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
          <span class="small muted">{{ page }} / {{ Math.ceil(total / size) }}</span>
          <button class="btn sm" :disabled="page >= Math.ceil(total / size)" @click="goPage(page + 1)">下一页</button>
        </div>
      </template>

      <!-- ============ 板块 ============ -->
      <template v-if="tab === 'boards'">
        <div class="board-grid">
          <div v-for="b in boards" :key="b.id" class="board-card" :class="{ locked: b.status === 'locked' }">
            <div class="bc-head">
              <span class="bc-icon">{{ b.icon || '💬' }}</span>
              <div class="grow">
                <div class="bc-name">{{ b.name }}</div>
                <div class="small muted">{{ b.intro || '暂无简介' }}</div>
              </div>
              <span class="badge" :class="b.status === 'open' ? 'green' : 'red'">
                {{ b.status === 'open' ? '开放' : '锁定' }}
              </span>
            </div>
            <div class="bc-meta">
              <span>{{ b.posts }} 帖</span>
              <span>·</span>
              <span>排序 {{ b.sort }}</span>
              <span>·</span>
              <span>{{ ROLE_TEXT[b.post_min_role] || '所有人' }}可发</span>
            </div>
            <div class="bc-actions">
              <button class="btn ghost sm" @click="editBoard(b)">编辑</button>
              <button class="btn ghost sm" @click="toggleBoardLock(b)">
                {{ b.status === 'open' ? '锁定' : '解锁' }}
              </button>
              <button class="btn ghost sm" style="color: var(--red)" @click="removeBoard(b)">删除</button>
            </div>
          </div>

          <div v-if="!boards.length" class="empty" style="grid-column: 1 / -1">
            还没有板块，先建一个「综合讨论」吧
            <button class="btn sm primary" style="margin-left: 10px" @click="newBoard">新建板块</button>
          </div>
        </div>
      </template>

      <!-- ============ 回复 ============ -->
      <template v-if="tab === 'replies'">
        <div class="forum-bar">
          <select v-model="rFilter" @change="rPage = 1; loadReplies()" style="width: 140px">
            <option value="">全部状态</option>
            <option value="normal">正常</option>
            <option value="deleted">已删除</option>
          </select>
          <div class="spacer"></div>
          <span class="small muted">共 {{ rTotal }} 条</span>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th style="width: 110px">作者</th>
                <th>内容</th>
                <th style="width: 200px">所属帖子</th>
                <th style="width: 80px">状态</th>
                <th style="width: 140px">时间</th>
                <th class="right" style="width: 90px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r0 in replies" :key="r0.id">
                <td class="small">
                  <span class="mono">{{ r0.author }}</span>
                  <span v-if="r0.role === 'admin'" class="badge green" style="margin-left: 4px; zoom: 0.85">官方</span>
                </td>
                <td style="white-space: pre-wrap; max-width: 380px">{{ r0.content }}</td>
                <td class="small muted ellipsis">{{ r0.post_title || '-' }}</td>
                <td>
                  <span class="badge" :class="r0.status === 'normal' ? 'green' : 'red'">
                    {{ r0.status === 'normal' ? '正常' : '已删除' }}
                  </span>
                </td>
                <td class="small nowrap muted">{{ fmtTime(r0.time) }}</td>
                <td class="right">
                  <button class="btn ghost sm" style="color: var(--red)" @click="delReplyRow(r0)">删除</button>
                </td>
              </tr>
              <tr v-if="!replies.length"><td colspan="6"><div class="empty">暂无回复</div></td></tr>
            </tbody>
          </table>
        </div>

        <div v-if="rTotal > 30" class="pager">
          <button class="btn sm" :disabled="rPage <= 1" @click="rPage--; loadReplies()">上一页</button>
          <span class="small muted">{{ rPage }} / {{ Math.ceil(rTotal / 30) }}</span>
          <button class="btn sm" :disabled="rPage >= Math.ceil(rTotal / 30)" @click="rPage++; loadReplies()">下一页</button>
        </div>
      </template>
    </div>

    <!-- ============ 板块弹窗 ============ -->
    <div v-if="boardForm" class="modal-mask" @click.self="boardForm = null">
      <div class="modal">
        <div class="modal-head">
          <span>{{ boardForm.id ? '编辑板块' : '新建板块' }}</span>
          <div class="spacer"></div>
          <button class="btn ghost sm" @click="boardForm = null">✕</button>
        </div>
        <div class="modal-body">
          <div class="field-row">
            <div class="field" style="width: 90px">
              <label>图标</label>
              <input v-model="boardForm.icon" maxlength="4" placeholder="💬" />
            </div>
            <div class="field grow">
              <label>板块名称</label>
              <input v-model="boardForm.name" placeholder="综合讨论" />
            </div>
          </div>
          <div class="field">
            <label>简介</label>
            <input v-model="boardForm.intro" placeholder="一句话说明这个板块聊什么" />
          </div>
          <div class="field-row">
            <div class="field grow">
              <label>排序（越小越靠前）</label>
              <input v-model.number="boardForm.sort" type="number" />
            </div>
            <div class="field grow">
              <label>发帖权限</label>
              <select v-model="boardForm.post_min_role">
                <option value="all">所有人</option>
                <option value="vip">仅会员</option>
                <option value="admin">仅站长</option>
              </select>
            </div>
            <div v-if="boardForm.id" class="field grow">
              <label>状态</label>
              <select v-model="boardForm.status">
                <option value="open">开放</option>
                <option value="locked">锁定</option>
              </select>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn" @click="boardForm = null">取消</button>
          <button class="btn primary" @click="saveBoard">保存</button>
        </div>
      </div>
    </div>

    <!-- ============ 官方发帖弹窗 ============ -->
    <div v-if="composer" class="modal-mask" @click.self="composer = null">
      <div class="modal" style="width: 620px">
        <div class="modal-head">
          <span>官方发帖</span>
          <div class="spacer"></div>
          <button class="btn ghost sm" @click="composer = null">✕</button>
        </div>
        <div class="modal-body">
          <div class="field-row">
            <div class="field grow">
              <label>板块</label>
              <select v-model="composer.board_id">
                <option v-for="b in boards" :key="b.id" :value="b.id">{{ b.name }}</option>
              </select>
            </div>
            <div class="field" style="width: 120px">
              <label>置顶</label>
              <label class="switch-row"><input v-model="composer.pinned" type="checkbox" /> 置顶显示</label>
            </div>
          </div>
          <div class="field">
            <label>标题</label>
            <input v-model="composer.title" placeholder="帖子标题" maxlength="160" />
          </div>
          <div class="field">
            <label>正文</label>
            <textarea v-model="composer.content" style="min-height: 180px" placeholder="支持换行，暂不支持 Markdown 渲染"></textarea>
          </div>
          <div class="small muted">以「官方」身份发布，帖子会带绿色官方标记。</div>
        </div>
        <div class="modal-foot">
          <button class="btn" @click="composer = null">取消</button>
          <button class="btn primary" @click="publish">发布</button>
        </div>
      </div>
    </div>

    <!-- ============ 帖子详情 ============ -->
    <div v-if="detail" class="modal-mask" @click.self="detail = null">
      <div class="modal" style="width: 720px; max-height: 84vh; display: flex; flex-direction: column">
        <div class="modal-head">
          <span class="ellipsis">{{ detail.post.title }}</span>
          <div class="spacer"></div>
          <button class="btn ghost sm" @click="detail = null">✕</button>
        </div>
        <div class="modal-body" style="overflow: auto">
          <div class="post-meta">
            <span class="mono">{{ detail.post.author }}</span>
            <span v-if="detail.post.role === 'admin'" class="badge green">官方</span>
            <span class="muted small">· {{ detail.post.board }}</span>
            <span class="muted small">· {{ fmtTime(detail.post.time) }}</span>
            <span class="muted small">· 浏览 {{ detail.post.views }}</span>
            <span class="muted small">· 点赞 {{ detail.post.likes }}</span>
          </div>
          <div class="post-body">{{ detail.post.content }}</div>

          <div class="reply-head">回复 {{ detail.replies.length }}</div>
          <div v-for="(rep, i) in detail.replies" :key="rep.id" class="reply-item" :class="{ sub: rep.parent_id }">
            <div class="reply-line">
              <span class="mono small">{{ rep.author }}</span>
              <span v-if="rep.role === 'admin'" class="badge green" style="zoom: 0.8">官方</span>
              <span class="small muted">{{ fmtTime(rep.time) }}</span>
              <div class="spacer"></div>
              <span class="small muted">#{{ i + 1 }}</span>
              <button class="btn ghost sm" style="color: var(--red); zoom: 0.85" @click="delReply(rep)">删除</button>
            </div>
            <div class="reply-content">{{ rep.content }}</div>
          </div>
          <div v-if="!detail.replies.length" class="empty" style="padding: 20px">还没有回复</div>

          <div class="field" style="margin-top: 16px">
            <label>以官方身份回复</label>
            <textarea v-model="replyText" style="min-height: 90px" placeholder="说点什么…"></textarea>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn" @click="detail = null">关闭</button>
          <button class="btn primary" @click="sendReply">发送回复</button>
        </div>
      </div>
    </div>
  </template>
</template>

<style scoped>
/* 概览条 */
.forum-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-bottom: 16px;
}
.fs-item {
  background: var(--paper-2);
  border: 1px solid var(--border);
  border-radius: 0;
  padding: 16px 18px;
  position: relative;
  overflow: hidden;
}
.fs-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 100%;
  background: var(--border);
}
.fs-item.hot::before {
  background: var(--warn);
}
.fs-n {
  font-size: 26px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.fs-t {
  font-size: 12px;
  color: var(--muted);
  margin-top: 4px;
}

/* 工具栏 */
.forum-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0 14px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 4px;
}
.forum-bar input,
.forum-bar select {
  height: 32px;
  font-size: 13px;
}

/* 表格里的隐藏行 */
.row-hidden {
  opacity: 0.55;
}
.pin {
  font-size: 14px;
}
.forum-title {
  font-weight: 600;
  cursor: pointer;
  color: var(--text);
}
.forum-title:hover {
  color: var(--primary);
}
.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 380px;
}

/* 板块卡片 */
.board-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 14px;
  padding: 16px 0 4px;
}
.board-card {
  border: 1px solid var(--border);
  border-radius: 0;
  padding: 16px;
  background: var(--paper-2);
  transition: border-color 0.15s;
}
.board-card:hover {
  border-color: var(--line);
}
.board-card.locked {
  background: var(--paper-2);
}
.bc-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.bc-icon {
  font-size: 22px;
  line-height: 1.2;
}
.bc-name {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 3px;
}
.bc-meta {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--muted);
  margin: 12px 0 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border);
}
.bc-actions {
  display: flex;
  gap: 6px;
}

/* 分页 */
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px 0 4px;
}

/* 详情弹窗 */
.post-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}
.post-body {
  white-space: pre-wrap;
  line-height: 1.85;
  padding: 18px 0;
  font-size: 14px;
}
.reply-head {
  font-size: 13px;
  font-weight: 600;
  padding: 10px 0;
  border-top: 1px solid var(--border);
  color: var(--muted);
}
.reply-item {
  padding: 10px 12px;
  border-radius: 0;
  background: var(--paper-2);
  margin-bottom: 8px;
}
.reply-item.sub {
  margin-left: 24px;
  background: var(--paper-3);
}
.reply-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.reply-content {
  white-space: pre-wrap;
  font-size: 13px;
  line-height: 1.7;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  height: 36px;
}
.grow {
  flex: 1;
}
</style>
