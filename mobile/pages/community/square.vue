<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page">    <!-- 板块横滑 -->
    <scroll-view scroll-x class="boards" :show-scrollbar="false">
      <view class="board" :class="{ on: boardId === '' }" @click="pick('')" hover-class="hov">
        <text class="board-name">全部</text>
      </view>
          <view v-for="b in boards" :key="b.id" class="board" :class="{ on: boardId === b.id }" @click="pick(b.id)" hover-class="hov">
        <text class="board-name ellipsis">{{ b.name }}</text>
        <text class="board-n mono">{{ b.posts }}</text>
      </view>
    </scroll-view>

    <!-- 搜索 + 发帖 -->
    <view class="bar">
      <input
        class="input bar-input"
        v-model="kw"
        placeholder="搜标题 / 内容 / 作者"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="reload"
      />
      <button class="btn btn-sm btn-primary" @click="openCompose">发帖</button>
    </view>

    <view class="seg">
      <view class="seg-item" :class="{ on: sort === 'active' }" @click="setSort('active')" hover-class="hov"><text>最新回复</text></view>
      <view class="seg-item" :class="{ on: sort === 'new' }" @click="setSort('new')" hover-class="hov"><text>最新发布</text></view>
      <view class="seg-item" :class="{ on: sort === 'hot' }" @click="setSort('hot')" hover-class="hov"><text>最热</text></view>
    </view>

    <!-- 帖子流 -->
    <view class="card card-flat">
      <view v-if="!posts.length" class="empty"><text>{{ loading ? 'LOADING…' : '还没有帖子，来发第一条' }}</text></view>
      <view v-for="p in posts" :key="p.id" class="li post" @click="openPost(p)" hover-class="hov">
        <view class="grow">
          <view class="row" style="flex-wrap: wrap">
            <text v-if="p.pinned === 'true'" class="tag pin">置顶</text>
            <text v-if="p.spotlight === 'true'" class="tag star">精华</text>
            <text v-if="p.locked === 'true'" class="tag lock">锁定</text>
            <text class="post-title ellipsis">{{ p.title }}</text>
          </view>
          <view class="post-ex ellipsis"><text>{{ p.excerpt }}</text></view>
          <view class="post-meta mono">
            <text class="board-tag">{{ p.board }}</text><text>
            · {{ p.author }}</text><text v-if="p.role === 'platform'" class="plat-inline">（平台）</text><text>
            · {{ p.replies }} 回 · {{ p.likes }} 赞
          </text></view>
        </view>
      </view>
    </view>

    <view class="pager" v-if="total > size">
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page <= 1 }" @click="turn(-1)">上一页</button>
      <text class="tiny mono muted">{{ page }} / {{ maxPage }}</text>
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page >= maxPage }" @click="turn(1)">下一页</button>
    </view>

    <!-- 发帖 -->
    <view v-if="compose" class="mask" @click="compose = null" hover-class="hov">
      <view class="sheet" @click.stop hover-class="hov">
        <view class="sheet-hd">
          <view class="sheet-title grow"><text>发布新帖</text></view>
          <text class="sheet-x mono" @click="compose = null">✕</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <view class="label"><text>板块</text></view>
            <view class="row gap" style="flex-wrap: wrap">
              <view
                v-for="b in boards"
                :key="b.id"
                class="chip"
                :class="{ on: composeForm.board_id === b.id }"
                @click="setBoardId(b.id)" hover-class="hov"
              ><text>
                {{ b.name }}
              </text></view>
            </view>
          </view>
          <view class="field">
            <view class="label"><text>标题</text></view>
            <input class="input" v-model="composeForm.title" placeholder="一句话说清主题" placeholder-class="placeholder" />
          </view>
          <view class="field">
            <view class="label"><text>正文</text></view>
            <textarea class="textarea" v-model="composeForm.content" placeholder="详细描述…" placeholder-class="placeholder" />
          </view>
          <button class="btn btn-primary btn-block" @click="submitPost">发布</button>
        </scroll-view>
      </view>
    </view>

    <!-- 帖子详情 -->
    <view v-if="cur" class="mask" @click="closePost" hover-class="hov">
      <view class="sheet sheet-tall" @click.stop hover-class="hov">
        <view class="sheet-hd">
          <view class="grow">
            <view class="sheet-title"><text>{{ curTitle }}</text></view>
            <view class="tiny faint mono"><text>
              {{ curMeta }}
            </text></view>
          </view>
          <text class="sheet-x mono" @click="closePost">✕</text>
        </view>

        <scroll-view scroll-y class="sheet-body" :show-scrollbar="false">
          <view v-if="detailLoading" class="empty"><text>读取中…</text></view>

          <template v-else-if="detail">
            <!-- 楼主层 -->
            <view class="op-card">
              <view class="av">
                <image v-if="postObj.qq" class="av-img" :src="qqAvatar(postObj.qq)" mode="aspectFill" />
                <text v-else class="av-txt">{{ initial(postObj.author) }}</text>
              </view>
              <view class="grow">
                <view class="name-row">
                  <text class="name">{{ postObj.author }}</text>
                  <text class="badge op">楼主</text>
                  <text v-if="postObj.role === 'platform'" class="badge plat">平台</text>
                </view>
                <view class="sub mono"><text>1楼 · {{ fmtTime(postObj.time) }} · {{ postObj.views }} 阅</text></view>
              </view>
            </view>

            <view class="op-body"><text>{{ postObj.content }}</text></view>

            <view class="op-acts">
              <view class="pill" :class="{ on: detailLiked }" @click="like('post', cur?.id)" hover-class="hov">
                <text>{{ detailLiked ? '♥ 已赞' : '♡ 点赞' }} {{ postObj.likes }}</text>
              </view>
              <view v-if="postObj.mine" class="pill danger" @click="removePost" hover-class="hov"><text>删除</text></view>
              <view class="grow"></view>
              <text v-if="postObj.locked === 'true'" class="badge lock">已锁定</text>
            </view>

            <!-- 回复列表：楼主 / 楼层 / 回复对象 -->
            <view class="rp-hd">
              <text class="rp-hd-t">全部回复</text>
              <text class="rp-hd-n mono">{{ replyList.length }}</text>
            </view>
            <view v-if="!replyList.length" class="rp-empty"><text>还没有回复，来抢沙发</text></view>
            <view v-for="(r, i) in replyList" :key="r.id" class="reply" :class="{ child: r.parent_id != '' }">
              <view class="rp-head">
                <view class="av sm">
                  <image v-if="r.qq" class="av-img" :src="qqAvatar(r.qq)" mode="aspectFill" />
                  <text v-else class="av-txt">{{ initial(r.author) }}</text>
                </view>
                <view class="grow">
                  <view class="name-row">
                    <text class="name">{{ r.author }}</text>
                    <text v-if="isOp(r)" class="badge op">楼主</text>
                    <text v-if="r.role === 'platform'" class="badge plat">平台</text>
                  </view>
                  <view class="sub mono"><text>{{ i + 2 }}楼 · {{ fmtTime(r.time) }}</text></view>
                </view>
              </view>
              <view v-if="parentOf(r) != ''" class="quote"><text>回复 @{{ parentOf(r) }}</text></view>
              <view class="rp-body"><text>{{ r.content }}</text></view>
              <view class="rp-acts">
                <text class="rp-act" :class="{ hot: r.liked }" @click="like('reply', r.id)">{{ r.liked ? '♥ 已赞' : '♡ 赞' }}</text>
                <text class="rp-act" @click="replyTo(r)">↩ 回复</text>
              </view>
            </view>
          </template>
        </scroll-view>

        <!-- 底部固定回复栏 -->
        <view v-if="detail" class="sheet-ft">
          <view v-if="replyTarget" class="ft-to">
            <text class="ft-to-t">回复 @{{ replyTarget.author }}</text>
            <text class="ft-to-x" @click="replyTarget = null">取消</text>
          </view>
          <view v-if="postObj.locked === 'true'" class="ft-locked"><text>该帖已被锁定，暂时无法回复</text></view>
          <view v-else class="ft-row">
            <input
              class="input ft-input"
              v-model="replyTxt"
              :placeholder="replyPlaceholder"
              placeholder-class="placeholder"
              confirm-type="send"
              @confirm="sendReply"
            />
            <button class="btn btn-sm btn-primary ft-btn" @click="sendReply">发送</button>
          </view>
        </view>
      </view>
    </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import {
  squareBoards,
  squarePosts,
  squarePost,
  squareCreate,
  squareReply,
  squareLike,
  squareDelete,
} from '@/utils/platform-api.js'
import { isLogin } from '@/utils/store.js'
import { datetime, confirm, toast, toNum, toArr, toStr, toObj } from '@/utils/format.js'

/** 站长身份：接口走 /admin/api/square_* */
const AS = 'boss'

const boards = ref([])
const boardId = ref('')
const sort = ref('active')
const kw = ref('')
const page = ref(1)
const size = 15
const total = ref(0)
const posts = ref([])
const loading = ref(false)

const maxPage = computed(() => Math.max(1, Math.ceil(total.value / size)))

const compose = ref(null)
const composeForm = reactive({ board_id: '', title: '', content: '' })

const cur = ref(null)
const detail = ref(null)
const detailLoading = ref(false)
const replyTxt = ref('')
const replyTarget = ref(null)

const replyPlaceholder = computed(() =>
  replyTarget.value == null ? '说点什么…' : '回复 @' + toStr(replyTarget.value['author'])
)

/** 头像：绑定 QQ 用 qlogo，没绑退化成用户名首字符 */
const qqAvatar = ( qq) => 'https://q1.qlogo.cn/g?b=qq&nk=' + toStr(qq) + '&s=100'
const initial = ( s) => {
  const t = toStr(s).trim()
  return t == '' ? '?' : t.slice(0, 1).toUpperCase()
}

/** 该条回复是不是楼主本人（名 + 身份都一致才算） */
function isOp( r) {
  const p = postObj.value
  if (p == null) return false
  return toStr(r['author']) === toStr(p['author']) && toStr(r['role']) === toStr(p['role'])
}

/** 被回复人：parent_id 指向同一楼里某条回复的 id */
function parentOf( r) {
  const pid = toStr(r['parent_id'])
  if (pid == '') return ''
  const hit = replyList.value.find((x) => toStr(x['id']) === pid)
  return hit == null ? '' : toStr(hit['author'])
}

const curTitle = computed(() => cur.value == null ? '' : toStr((cur.value)['title']))
const curMeta = computed(() => {
  if (cur.value == null) return ''
  const c = cur.value
  return toStr(c['board']) + ' · ' + toStr(c['author']) + ' · ' + datetime(c['time'])
})

const postObj = ref({})
const replyList = ref([])
const detailLiked = ref(false)

function syncDetail() {
  if (detail.value == null) {
    postObj.value = {}
    replyList.value = []
    detailLiked.value = false
    return
  }
  const d = detail.value
  postObj.value = toObj(d['post'])
  replyList.value = toArr(d['replies'])
  detailLiked.value = d['liked'] === true
}

async function loadBoards() {
  try {
    const r = await squareBoards(AS)
    boards.value = toArr(r.list)
    if (!composeForm.board_id) {
      const b0 = boards.value[0]
      composeForm.board_id = toStr(b0?.id)
    }
  } catch (e) {}
}

async function load() {
  if (!isLogin()) return
  loading.value = true
  try {
    const r = await squarePosts(AS, { board_id: boardId.value, keyword: kw.value, sort: sort.value, page: page.value, size })
    posts.value = toArr(r.list)
    total.value = toNum(r.total)
  } catch (e) {
  } finally {
    loading.value = false
  }
}

function reload() {
  page.value = 1
  load()
}

function fmtTime( ts) {
  return datetime(ts)
}

function setBoardId( id) {
  composeForm.board_id = toStr(id)
}

function pick( id) {
  boardId.value = toStr(id)
  reload()
}

function setSort( s) {
  sort.value = toStr(s)
  reload()
}

function turn( d) {
  const next = page.value + d
  if (next < 1 || next > maxPage.value) return
  page.value = next
  load()
}

function openCompose() {
  composeForm.title = ''
  composeForm.content = ''
  if (!composeForm.board_id) {
    const b0 = boards.value[0]
    composeForm.board_id = toStr(b0?.id)
  }
  compose.value = true
}

async function submitPost() {
  if (!composeForm.title.trim()) return toast('标题不能为空')
  if (!composeForm.content.trim()) return toast('正文不能为空')
  try {
    await squareCreate(AS, {
      board_id: composeForm.board_id,
      title: composeForm.title.trim(),
      content: composeForm.content.trim(),
    })
    toast('已发布')
    compose.value = null
    reload()
  } catch (e) {}
}

async function openPost( p) {
  cur.value = p
  detail.value = null
  detailLoading.value = true
  replyTxt.value = ''
  replyTarget.value = null
  try {
    detail.value = await squarePost(AS, toStr(p.id))
    syncDetail()
  } catch (e) {
  } finally {
    detailLoading.value = false
  }
}

function closePost() {
  cur.value = null
  detail.value = null
  replyTarget.value = null
  replyTxt.value = ''
  syncDetail()
}

async function refreshPost() {
  const pid = toStr(cur.value?.id)
  detail.value = await squarePost(AS, pid)
  cur.value = toObj(detail.value?.post)
  syncDetail()
}

async function like( type, id) {
  const key = toStr(id)
  try {
    const r = await squareLike(AS, key, type)
    if (type == 'post' && detail.value != null) {
      const d = detail.value
      d['liked'] = r.liked === 'true'
      const p = toObj(d['post'])
      p['likes'] = r.likes
      const c = cur.value
      if (c != null) c['likes'] = r.likes
    } else if (detail.value != null) {
      const d = detail.value
      const one = toArr(d['replies']).find((x) => x.id == key)
      if (one != null) one['liked'] = !(one['liked'] === true)
    }
    syncDetail()
  } catch (e) {}
}

function replyTo( r) {
  replyTarget.value = toObj(r)
  replyTxt.value = ''
}

async function sendReply() {
  if (!replyTxt.value.trim()) return toast('请输入回复内容')
  try {
    await squareReply(AS, {
      post_id: toStr(cur.value?.id),
      content: replyTxt.value.trim(),
      parent_id: toStr(replyTarget.value?.id),
    })
    replyTxt.value = ''
    replyTarget.value = null
    toast('已回复')
    await refreshPost()
    await load()
  } catch (e) {}
}

async function removePost() {
  if (!(await confirm('删除后不再显示，确定？', '删除帖子'))) return
  try {
    await squareDelete(AS, toStr(cur.value?.id))
    toast('已删除')
    closePost()
    await load()
  } catch (e) {}
}

/** 从首页带过来的帖子 id：列表加载完后自动展开详情 */
let pendingId = ''

onLoad((q) => {
  const o = q
  if (o['id'] != null) pendingId = toStr(o['id'])
})

onShow(async () => {
  if (!isLogin()) return
  await loadBoards()
  await load()
  if (pendingId != '') {
    const id = pendingId
    pendingId = ''
    // 优先用列表里已有的一条，省一次请求；列表没有就按 id 取
    const hit = posts.value.find((x) => x.id == id)
    openPost(hit != null ? hit : ({ id: id }))
  }
})

async function doRefresh() {
  await load()
  uni.stopPullDownRefresh()
}

onPullDownRefresh(() => {
  doRefresh()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.boards {
  white-space: nowrap;
  margin-bottom: 16rpx;
}

.board {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  height: 62rpx;
  padding: 0 22rpx;
  margin-right: 12rpx;
  border: 1rpx solid rgba(20, 22, 15, 0.12);
  background-color: #eaeef7;
  border-radius: 999rpx;
  vertical-align: middle;
}

.board.on {
  background-color: #131a30;
  border-color: #131a30;
}

.board.on .board-name, .board.on .board-n {
  color: #e7ebf4;
}

.board-name {
  font-size: 25rpx;
  color: #131a30;
  max-width: 220rpx;
}

.board-n {
  font-size: 19rpx;
  margin-left: 8rpx;
  color: #9a9e90;
}

.bar {
  display: flex;
  flex-direction: row;
  margin-bottom: 16rpx;
}

.bar-input {
  flex: 1;
  height: 76rpx;
}

.pager {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  padding: 20rpx 0;
}

.post {
  align-items: flex-start;
  padding: 22rpx 24rpx;
}

.post-title {
  font-size: 27rpx;
  font-weight: 600;
  flex: 1;
  min-width: 0;
}

.post-ex {
  font-size: 23rpx;
  color: #6b6f62;
  margin-top: 6rpx;
}

.post-meta {
  font-size: 20rpx;
  color: #9a9e90;
  margin-top: 8rpx;
}

.board-tag {
  color: #0eb58a;
}

.plat-inline {
  color: #4b3f8f;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  font-size: 18rpx;
}

.tag {
  font-size: 18rpx;
  line-height: 30rpx;
  padding: 0 8rpx;
  border: 1rpx solid rgba(20, 22, 15, 0.22);
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  letter-spacing: 1rpx;
  flex-shrink: 0;
}

.tag.pin {
  border-color: rgba(165, 31, 31, 0.4);
  color: #a51f1f;
}

.tag.star {
  border-color: rgba(138, 90, 0, 0.4);
  color: #8a5a00;
}

.tag.lock {
  color: #6b6f62;
}

.chip {
  padding: 10rpx 18rpx;
  border: 1rpx solid rgba(20, 22, 15, 0.12);
  font-size: 24rpx;
  color: #6b6f62;
}

.chip.on {
  background-color: #0eb58a;
  border-color: #0eb58a;
  color: #eaeef7;
}

.mask {
  position: fixed;
  inset: 0;
  z-index: 800;
  background-color: rgba(20, 22, 15, 0.42);
  display: flex;
  flex-direction: row;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  max-height: 82vh;
  background-color: #eaeef7;
  border-top: 3rpx solid #0eb58a;
  display: flex;
  flex-direction: column;
}

/* 详情抽屉：固定高度，内容区交给 scroll-view 滚动 */
.sheet-tall {
  height: 82vh;
}

.sheet-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 24rpx 26rpx 18rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.12);
}

.sheet-title {
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.35;
}

.sheet-x {
  font-size: 30rpx;
  color: #6b6f62;
  padding: 8rpx 12rpx;
}

.sheet-body {
  padding: 22rpx 26rpx 40rpx;
  flex: 1;
  overflow: hidden;
}

.content {
  font-size: 26rpx;
  line-height: 1.75;
  white-space: pre-wrap;
  word-break: break-word;
}

/* ---------------- 详情：楼主层 ---------------- */
.op-card {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.av {
  width: 74rpx;
  height: 74rpx;
  border-radius: 999rpx;
  background-color: #131a30;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  margin-right: 18rpx;
  flex-shrink: 0;
}

.av.sm {
  width: 56rpx;
  height: 56rpx;
  margin-right: 14rpx;
}

.av-img {
  width: 100%;
  height: 100%;
}

.av-txt {
  font-size: 28rpx;
  font-weight: 700;
  color: #eaeef7;
}

.av.sm .av-txt {
  font-size: 23rpx;
}

.name-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
}

.name {
  font-size: 26rpx;
  font-weight: 600;
  color: #131a30;
  margin-right: 10rpx;
}

.badge {
  font-size: 18rpx;
  line-height: 30rpx;
  padding: 0 10rpx;
  margin-right: 8rpx;
  border-radius: 6rpx;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
}

.badge.op {
  background-color: #0eb58a;
  color: #f2fbf7;
}

.badge.plat {
  border: 1rpx solid rgba(75, 63, 143, 0.55);
  color: #4b3f8f;
}

.badge.lock {
  border: 1rpx solid rgba(20, 22, 15, 0.22);
  color: #6b6f62;
}

.sub {
  font-size: 20rpx;
  color: #9a9e90;
  margin-top: 6rpx;
}

.op-body {
  font-size: 27rpx;
  line-height: 1.8;
  color: #20263a;
  margin-top: 20rpx;
  white-space: pre-wrap;
  word-break: break-word;
}

.op-acts {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 22rpx;
  padding-top: 18rpx;
  border-top: 1rpx dashed rgba(20, 22, 15, 0.12);
}

.pill {
  height: 56rpx;
  padding: 0 22rpx;
  margin-right: 12rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  border: 1rpx solid rgba(20, 22, 15, 0.14);
  border-radius: 999rpx;
  font-size: 22rpx;
  color: #6b6f62;
  background-color: #e7ebf4;
}

.pill.on {
  border-color: #0eb58a;
  background-color: rgba(14, 181, 138, 0.1);
  color: #0a8f6d;
}

.pill.danger {
  border-color: rgba(165, 31, 31, 0.32);
  color: #a51f1f;
}

.rp-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 30rpx;
}

.rp-hd-t {
  font-size: 24rpx;
  font-weight: 700;
  color: #131a30;
  letter-spacing: 1rpx;
}

.rp-hd-n {
  font-size: 20rpx;
  color: #0eb58a;
  margin-left: 10rpx;
}

.rp-empty {
  font-size: 22rpx;
  color: #9a9e90;
  padding: 18rpx 0;
}

.reply {
  padding: 20rpx 0;
  border-bottom: 1rpx dashed rgba(20, 22, 15, 0.12);
}

/* 楼中楼：缩进 + 左侧竖线，一眼看出是回复别人 */
.reply.child {
  margin-left: 26rpx;
  padding-left: 18rpx;
  border-left: 3rpx solid rgba(14, 181, 138, 0.45);
}

.rp-head {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.rp-body {
  font-size: 25rpx;
  line-height: 1.72;
  color: #20263a;
  margin-top: 12rpx;
  white-space: pre-wrap;
  word-break: break-word;
}

.quote {
  display: flex;
  flex-direction: row;
  align-items: center;
  align-self: flex-start;
  margin-top: 12rpx;
  padding: 4rpx 14rpx;
  background-color: rgba(14, 181, 138, 0.1);
  border-radius: 6rpx;
  font-size: 20rpx;
  color: #0a8f6d;
}

.rp-acts {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 12rpx;
}

.rp-act {
  font-size: 21rpx;
  color: #9a9e90;
  margin-right: 32rpx;
}

.rp-act.hot {
  color: #0eb58a;
}

/* 底部回复栏 */
.sheet-ft {
  border-top: 1rpx solid rgba(20, 22, 15, 0.12);
  padding: 16rpx 26rpx 24rpx;
  background-color: #e4e9f4;
}

.ft-to {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 12rpx;
}

.ft-to-t {
  font-size: 21rpx;
  color: #0a8f6d;
}

.ft-to-x {
  font-size: 21rpx;
  color: #9a9e90;
  margin-left: 16rpx;
}

.ft-row {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.ft-input {
  flex: 1;
  height: 74rpx;
}

.ft-btn {
  margin-left: 14rpx;
  flex-shrink: 0;
}

.ft-locked {
  font-size: 22rpx;
  color: #9a9e90;
  padding: 10rpx 0;
}

.hot {
  color: #0eb58a;
}

/* 暗色：板块按钮 / 弹层跟随换肤 */
.theme-dark .board {
  background-color: #1a2347;
  border-color: rgba(255, 255, 255, 0.1);
}

.theme-dark .board-name {
  color: #e9edf9;
}

.theme-dark .board.on {
  background-color: #2bd9a6;
  border-color: #2bd9a6;
}

.theme-dark .board.on .board-name,
.theme-dark .board.on .board-n {
  color: #0b1126;
}

.theme-dark .chip {
  border-color: rgba(255, 255, 255, 0.1);
  color: #9aa4c4;
}

.theme-dark .chip.on {
  background-color: #2bd9a6;
  border-color: #2bd9a6;
  color: #0b1126;
}

.theme-dark .sheet {
  background-color: #141c3a;
}

.theme-dark .sheet-x {
  color: #9aa4c4;
}

.theme-dark .post-ex {
  color: #9aa4c4;
}

.theme-dark .post-meta {
  color: #5e6a92;
}

/* 暗色：详情弹层 */
.theme-dark .name,
.theme-dark .rp-hd-t {
  color: #e9edf9;
}

.theme-dark .sub,
.theme-dark .rp-empty,
.theme-dark .rp-act,
.theme-dark .ft-to-x,
.theme-dark .ft-locked {
  color: #7c88ad;
}

.theme-dark .op-body,
.theme-dark .rp-body {
  color: #cdd5ea;
}

.theme-dark .av {
  background-color: #2bd9a6;
}

.theme-dark .av-txt {
  color: #0b1126;
}

.theme-dark .badge.op {
  background-color: #2bd9a6;
  color: #0b1126;
}

.theme-dark .badge.plat {
  border-color: rgba(169, 162, 255, 0.5);
  color: #b9b3ff;
}

.theme-dark .badge.lock {
  border-color: rgba(255, 255, 255, 0.2);
  color: #9aa4c4;
}

.theme-dark .pill {
  background-color: #1a2347;
  border-color: rgba(255, 255, 255, 0.14);
  color: #9aa4c4;
}

.theme-dark .pill.on {
  border-color: #2bd9a6;
  background-color: rgba(43, 217, 166, 0.14);
  color: #2bd9a6;
}

.theme-dark .op-acts,
.theme-dark .reply {
  border-color: rgba(255, 255, 255, 0.08);
}

.theme-dark .reply.child {
  border-left-color: rgba(43, 217, 166, 0.5);
}

.theme-dark .quote {
  background-color: rgba(43, 217, 166, 0.14);
  color: #2bd9a6;
}

.theme-dark .sheet-ft {
  background-color: #101736;
  border-top-color: rgba(255, 255, 255, 0.08);
}

.theme-dark .ft-to-t {
  color: #2bd9a6;
}
</style>
