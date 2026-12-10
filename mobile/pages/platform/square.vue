<template>
  <PfPage active="square" title="社区管理" subtitle="PLATFORM / COMMUNITY">
    <!-- 板块横向滚动 -->
    <scroll-view scroll-x class="boards" :show-scrollbar="false">
      <view class="board" :class="{ on: boardId === '' }" @click="pick('')" hover-class="hov">
        <text class="board-name">全部</text>
      </view>
      <view v-for="b in boards" :key="b.id" class="board" :class="{ on: boardId === b.id }" @click="pick(b.id)" hover-class="hov">
        <text class="board-name ellipsis">{{ b.name }}</text>
        <text class="board-n mono">{{ b.posts }}</text>
      </view>
      <view class="board board-add" @click="openBoard(null)" hover-class="hov"><text>＋</text></view>
    </scroll-view>

    <!-- 排序 + 搜索 -->
    <view class="bar">
      <input
        class="input bar-input"
        v-model="kw"
        placeholder="搜标题 / 作者"
        placeholder-class="placeholder"
        confirm-type="search"
        @confirm="reload"
      />
      <button class="btn btn-sm btn-primary" @click="reload">查询</button>
    </view>

    <view class="seg">
      <view class="seg-item" :class="{ on: sort === 'active' }" @click="setSort('active')" hover-class="hov"><text>最新回复</text></view>
      <view class="seg-item" :class="{ on: sort === 'new' }" @click="setSort('new')" hover-class="hov"><text>最新发布</text></view>
      <view class="seg-item" :class="{ on: sort === 'hot' }" @click="setSort('hot')" hover-class="hov"><text>最热</text></view>
    </view>

    <!-- 帖子列表 -->
    <view class="card card-flat">
      <view v-if="!posts.length" class="empty"><text>{{ loading ? 'LOADING…' : '还没有帖子' }}</text></view>
      <view v-for="p in posts" :key="p.id" class="li post" @click="openPost(p)" hover-class="hov">
        <view class="grow">
          <view class="row" style="flex-wrap: wrap">
            <text v-if="p.pinned === 'true'" class="tag pin">置顶</text>
            <text v-if="p.spotlight === 'true'" class="tag star">精华</text>
            <text v-if="p.locked === 'true'" class="tag lock">锁定</text>
            <text class="post-title ellipsis">{{ p.title }}</text>
          </view>
          <view class="post-ex ellipsis"><text>{{ p.excerpt }}</text></view>
          <view class="post-meta mono"><text>
            {{ p.board }} · {{ p.author }} · {{ p.replies }} 回 · {{ p.likes }} 赞 · {{ p.views }} 阅
          </text></view>
        </view>
      </view>
    </view>

    <view class="pager" v-if="total > size">
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page <= 1 }" @click="turn(-1)">上一页</button>
      <text class="tiny mono muted">{{ page }} / {{ maxPage }}</text>
      <button class="btn btn-sm btn-ghost" :class="{ 'btn-disabled': page >= maxPage }" @click="turn(1)">下一页</button>
    </view>

    <!-- 板块编辑 -->
    <view v-if="boardForm" class="mask" @click="boardForm = null" hover-class="hov">
      <view class="sheet" @click.stop hover-class="hov">
        <view class="sheet-hd">
          <view class="sheet-title grow"><text>{{ boardForm.id ? '编辑板块' : '新建板块' }}</text></view>
          <text class="sheet-x mono" @click="boardForm = null">✕</text>
        </view>
        <view class="sheet-body">
          <view class="field">
            <view class="label"><text>名称</text></view>
            <input class="input" v-model="boardForm.name" placeholder="技术互助" placeholder-class="placeholder" />
          </view>
          <view class="field">
            <view class="label"><text>简介</text></view>
            <input class="input" v-model="boardForm.intro" placeholder="一句话说明这个板块" placeholder-class="placeholder" />
          </view>
          <view class="field">
            <view class="label"><text>排序（小的在前）</text></view>
            <input class="input" v-model="boardForm.sort" type="number" placeholder="100" placeholder-class="placeholder" />
          </view>
          <view class="row gap" style="margin-bottom: 16rpx">
            <button
              class="btn btn-sm grow"
              :class="boardForm.status === 'locked' ? 'btn-primary' : ''"
              @click="boardForm.status = boardForm.status === 'locked' ? 'open' : 'locked'"
            >
              {{ boardForm.status === 'locked' ? '已锁定（不可发帖）' : '开放发帖' }}
            </button>
          </view>
          <button class="btn btn-primary btn-block" style="margin-bottom: 14rpx" @click="saveBoard">保存</button>
          <button v-if="boardForm.id" class="btn btn-danger btn-block" @click="removeBoard">删除板块</button>
        </view>
      </view>
    </view>

    <!-- 帖子详情 / 管理 -->
    <view v-if="cur" class="mask" @click="closePost" hover-class="hov">
      <view class="sheet sheet-tall" @click.stop hover-class="hov">
        <view class="sheet-hd">
          <view class="grow">
            <view class="sheet-title"><text>{{ curTitle }}</text></view>
            <view class="tiny faint mono"><text>{{ curMeta }}</text></view>
          </view>
          <text class="sheet-x mono" @click="closePost">✕</text>
        </view>

        <scroll-view scroll-y class="sheet-body">
          <!-- 管理动作 -->
          <view class="acts">
            <view class="act" :class="{ on: curPinned }" @click="flag('pinned', !curPinned)" hover-class="hov"><text>置顶</text></view>
            <view class="act" :class="{ on: curSpotlight }" @click="flag('spotlight', !curSpotlight)" hover-class="hov"><text>精华</text></view>
            <view class="act" :class="{ on: curLocked }" @click="flag('locked', !curLocked)" hover-class="hov"><text>锁定</text></view>
            <view class="act danger" @click="removePost" hover-class="hov"><text>删除</text></view>
          </view>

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
                <view class="sub mono"><text>1楼 · {{ datetime(postObj.time) }} · {{ postObj.views }} 阅</text></view>
              </view>
            </view>

            <view class="op-body"><text>{{ postObj.content }}</text></view>

            <!-- 回复列表：楼主 / 楼层 / 回复对象 -->
            <view class="rp-hd">
              <text class="rp-hd-t">全部回复</text>
              <text class="rp-hd-n mono">{{ replyList.length }}</text>
            </view>
            <view v-if="!replyList.length" class="rp-empty"><text>暂无回复</text></view>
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
                  <view class="sub mono"><text>{{ i + 2 }}楼 · {{ datetime(r.time) }}</text></view>
                </view>
              </view>
              <view v-if="parentOf(r) != ''" class="quote"><text>回复 @{{ parentOf(r) }}</text></view>
              <view class="rp-body"><text>{{ r.content }}</text></view>
            </view>
          </template>
        </scroll-view>

        <!-- 底部固定回复栏 -->
        <view v-if="detail" class="sheet-ft">
          <view v-if="postObj.locked === 'true'" class="ft-locked"><text>该帖已被锁定，仅平台可以继续回复</text></view>
          <view v-else class="ft-row">
            <input class="input ft-input" v-model="replyTxt" placeholder="以平台身份回复…" placeholder-class="placeholder" confirm-type="send" @confirm="sendReply" />
            <button class="btn btn-sm btn-primary ft-btn" @click="sendReply">发送</button>
          </view>
        </view>
      </view>
    </view>
  </PfPage>
</template>

<script setup>
import { useNavTheme } from '@/utils/theme.js'
import { ref, reactive, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import PfPage from '@/components/PfPage.vue'
import {
  squareBoards,
  squarePosts,
  squarePost,
  squareReply,
  squareFlag,
  squareDelete,
  squareBoardSave,
  squareBoardDelete,
} from '@/utils/platform-api.js'
import { isPlatformLogin } from '@/utils/pstore.js'
import { datetime as _datetime, confirm, toast, toNum, toArr, toStr, toObj } from '@/utils/format.js'

function datetime(v) { return _datetime(v) }

const AS = 'platform'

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

const cur = ref(null)
const detail = ref(null)
const detailLoading = ref(false)
const replyTxt = ref('')
const boardForm = ref(null)

const boardEdit = reactive({ id: '', name: '', intro: '', sort: '100', status: 'open' })

const postObj = ref({})
const replyList = ref([])

const curTitle = computed(() => cur.value == null ? '' : toStr((cur.value)['title']))
const curMeta = computed(() => {
  if (cur.value == null) return ''
  const c = cur.value
  return toStr(c['board']) + ' · ' + toStr(c['author']) + ' · ' + datetime(c['time'])
})
const curPinned = computed(() => cur.value != null && (cur.value)['pinned'] === 'true')
const curSpotlight = computed(() => cur.value != null && (cur.value)['spotlight'] === 'true')
const curLocked = computed(() => cur.value != null && (cur.value)['locked'] === 'true')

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

/** 被回复人：parent_id 指向同帖里某条回复的 id */
function parentOf( r) {
  const pid = toStr(r['parent_id'])
  if (pid == '') return ''
  const hit = replyList.value.find((x) => toStr(x['id']) === pid)
  return hit == null ? '' : toStr(hit['author'])
}

function fmtTime(ts) {
  return datetime(ts)
}

function syncDetail() {
  if (detail.value == null) {
    postObj.value = {}
    replyList.value = []
    return
  }
  const d = detail.value
  postObj.value = toObj(d['post'])
  replyList.value = toArr(d['replies'])
}

function mergeObj(base, patch) {
  const next = {}
  UTSJSONObject.keys(base).forEach((k) => {
    next[k] = base[k]
  })
  UTSJSONObject.keys(patch).forEach((k) => {
    next[k] = patch[k]
  })
  return next
}

async function loadBoards() {
  try {
    const r = await squareBoards(AS)
    boards.value = toArr(r['list'])
  } catch (e) {}
}

async function load() {
  if (!isPlatformLogin()) return
  loading.value = true
  try {
    const r = await squarePosts(AS, { board_id: boardId.value, keyword: kw.value, sort: sort.value, page: page.value, size })
    posts.value = toArr(r['list'])
    total.value = toNum(r['total'])
  } catch (e) {
  } finally {
    loading.value = false
  }
}

function reload() {
  page.value = 1
  load()
}

function pick(id) {
  boardId.value = toStr(id)
  reload()
}

function setSort(s) {
  sort.value = toStr(s)
  reload()
}

function turn(d) {
  const next = page.value + toNum(d)
  if (next < 1 || next > maxPage.value) return
  page.value = next
  load()
}

async function openPost(p) {
  const po = toObj(p)
  cur.value = po
  detail.value = null
  detailLoading.value = true
  replyTxt.value = ''
  syncDetail()
  try {
    detail.value = await squarePost(AS, toStr(po['id']))
  } catch (e) {
  } finally {
    detailLoading.value = false
  }
}

function closePost() {
  cur.value = null
  detail.value = null
  syncDetail()
}

async function refreshPost() {
  const r = await squarePost(AS, toStr(cur.value?.id))
  detail.value = r
  cur.value = mergeObj(toObj(cur.value), toObj(r['post']))
  syncDetail()
  await load()
}

async function flag(key, val) {
  const k = toStr(key)
  const p = {}
  p[k] = val === true ? 1 : 0
  try {
    await squareFlag(toStr(cur.value?.id), p)
    toast('已更新')
    await refreshPost()
  } catch (e) {}
}

async function removePost() {
  if (!(await confirm('删除后帖子将不再显示（软删除），确定？', '删除帖子'))) return
  try {
    await squareDelete(AS, toStr(cur.value?.id))
    toast('已删除')
    closePost()
    await load()
  } catch (e) {}
}

async function sendReply() {
  if (!replyTxt.value.trim()) return toast('请输入回复内容')
  try {
    await squareReply(AS, { post_id: toStr(cur.value?.id), content: replyTxt.value.trim() })
    replyTxt.value = ''
    toast('已回复')
    await refreshPost()
  } catch (e) {}
}

function openBoard(b) {
  if (b == null) {
    boardEdit.id = ''
    boardEdit.name = ''
    boardEdit.intro = ''
    boardEdit.sort = '100'
    boardEdit.status = 'open'
    boardForm.value = {}
    return
  }
  const o = toObj(b)
  boardEdit.id = toStr(o['id'])
  boardEdit.name = toStr(o['name'])
  boardEdit.intro = toStr(o['intro'])
  boardEdit.sort = toStr(o['sort'])
  boardEdit.status = toStr(o['status'])
  boardForm.value = o
}

function toggleBoardStatus() {
  boardEdit.status = boardEdit.status == 'locked' ? 'open' : 'locked'
}

async function saveBoard() {
  if (!boardEdit.name.trim()) return toast('板块名称不能为空')
  try {
    await squareBoardSave({
      id: boardEdit.id,
      name: boardEdit.name.trim(),
      intro: boardEdit.intro,
      sort: boardEdit.sort,
      status: boardEdit.status,
    })
    toast('已保存')
    boardForm.value = null
    await loadBoards()
  } catch (e) {}
}

async function removeBoard() {
  if (!(await confirm('板块下还有帖子时无法删除，确定删除该板块？', '删除板块'))) return
  try {
    await squareBoardDelete(boardEdit.id)
    toast('已删除')
    boardForm.value = null
    await loadBoards()
    reload()
  } catch (e) {}
}

onShow(() => {
  if (!isPlatformLogin()) return
  loadBoards()
  load()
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
  color: #9a9e90;
}

.board-add {
  color: #0eb58a;
  font-size: 30rpx;
  padding: 0 24rpx;
  border-style: dashed;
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

.tag.plat {
  border-color: #4b3f8f;
  color: #4b3f8f;
  font-size: 17rpx;
  line-height: 26rpx;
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

.acts {
  display: flex;
  flex-direction: row;
  margin-bottom: 22rpx;
}

.act {
  flex: 1;
  height: 64rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  border: 1rpx solid rgba(20, 22, 15, 0.12);
  color: #6b6f62;
}

.act.on {
  background-color: #0eb58a;
  border-color: #0eb58a;
  color: #eaeef7;
}

.act.danger {
  border-color: rgba(165, 31, 31, 0.45);
  color: #a51f1f;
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

/* 底部回复栏 */
.sheet-ft {
  border-top: 1rpx solid rgba(20, 22, 15, 0.12);
  padding: 16rpx 26rpx 24rpx;
  background-color: #e4e9f4;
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

/* 暗色 */
.theme-dark .name,
.theme-dark .rp-hd-t {
  color: #e9edf9;
}

.theme-dark .sub,
.theme-dark .rp-empty,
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
</style>
