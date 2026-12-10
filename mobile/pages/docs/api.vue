<template>
  <view class="page-wrap" :class="themeCls">
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page">    <!-- 顶部：基址 -->
    <view class="card base-card">
      <view class="card-hd">
        <view class="card-title"><text>请求基址 / ENDPOINT</text></view>
        <view class="badge badge-accent"><text>只读</text></view>
      </view>

      <view class="base-row" @click="copy(BASE)" hover-class="hov">
        <text class="base-label">线上域名</text>
        <text class="base-val mono">{{ BASE }}</text>
        <text class="copy-ic">复制</text>
      </view>

      <view class="base-row" @click="copy(BASE + '/api/接口名')" hover-class="hov">
        <text class="base-label">用户侧</text>
        <text class="base-val mono">/api/接口名</text>
      </view>
      <view class="base-row" @click="copy(BASE + '/admin/api/接口名')" hover-class="hov">
        <text class="base-label">管理侧</text>
        <text class="base-val mono">/admin/api/接口名</text>
      </view>

      <view class="tiny faint" style="margin-top: 14rpx; line-height: 1.8"><text>
        在 App 里把服务器地址填成上面的域名即可，</text><text style="color: #0eb58a">末尾不要带斜杠</text><text>。
      </text></view>
    </view>

    <!-- 接口约定 -->
    <view class="card">
      <view class="card-hd"><view class="card-title"><text>接口约定 / RULES</text></view></view>
      <view v-for="(r, i) in rules" :key="i" class="rule-row">
        <view class="rule-no mono"><text>{{ pad2(i + 1) }}</text></view>
        <view class="grow">
          <view class="rule-t"><text>{{ r.t }}</text></view>
          <view class="tiny faint rule-d"><text>{{ r.d }}</text></view>
        </view>
      </view>
    </view>

    <!-- 搜索 -->
    <view class="search">
      <input
        class="input grow"
        v-model="keyword"
        placeholder="搜索接口名 / 说明"
        placeholder-class="placeholder"
        confirm-type="search"
      />
      <text v-if="keyword" class="clear" @click="keyword = ''">清空</text>
    </view>

    <!-- 分栏 -->
    <view class="seg">
      <view class="seg-item" :class="{ on: tab === 'user' }" @click="tab = 'user'" hover-class="hov"><text>用户侧 {{ userCount }}</text></view>
      <view class="seg-item" :class="{ on: tab === 'admin' }" @click="tab = 'admin'" hover-class="hov"><text>管理侧 {{ adminCount }}</text></view>
      <view class="seg-item" :class="{ on: tab === 'sample' }" @click="tab = 'sample'" hover-class="hov"><text>示例</text></view>
      <view class="seg-item" :class="{ on: tab === 'pit' }" @click="tab = 'pit'" hover-class="hov"><text>易错</text></view>
    </view>

    <!-- 用户侧 -->
    <template v-if="tab === 'user'">
      <view v-if="!userGroupsFiltered.length" class="empty"><text>没有匹配的接口</text></view>
      <view v-for="g in userGroupsFiltered" :key="g.name" class="group">
        <view class="group-hd">
          <text class="group-name">{{ g.name }}</text>
          <text class="tiny faint mono">{{ g.items.length }}</text>
        </view>

        <view class="card card-flat">
          <view v-for="it in g.items" :key="it.name" class="ep-item" @click="openEp(it)" hover-class="hov">
            <view class="row between ep-top">
              <view class="row" style="min-width: 0">
                <text class="ep-name mono ellipsis">{{ it.name }}</text>
                <text v-if="it.key" class="key-tag">🔑</text>
              </view>
              <text class="tiny faint">›</text>
            </view>
            <view class="ep-in tiny faint mono ellipsis"><text>params: {{ it.in }}</text></view>
            <view class="ep-desc tiny"><text>{{ it.desc }}</text></view>
          </view>
        </view>
      </view>
    </template>

    <!-- 管理侧 -->
    <template v-else-if="tab === 'admin'">
      <view v-if="!adminGroupsFiltered.length" class="empty"><text>没有匹配的接口</text></view>
      <view v-for="g in adminGroupsFiltered" :key="g[0]" class="group">
        <view class="group-hd">
          <text class="group-name">{{ g[0] }}</text>
          <text class="tiny faint mono">{{ adminList(g[1]).length }}</text>
        </view>
        <view class="card card-flat" style="padding: 20rpx 22rpx">
          <view class="chip-wrap">
            <text v-for="n in adminList(g[1])" :key="n" class="chip mono" @click="openAdminEp(n)">{{ n }}</text>
          </view>
        </view>
      </view>
      <view class="card tip-card">
        <view class="tiny" style="line-height: 1.85"><text>
          鉴权两种：Web / 移动端用
          </text><text class="mono strong">Authorization: Bearer &lt;token&gt;</text><text>
          ；兼容原安卓管理端的 </text><text class="mono">backstage + password</text><text>。
          除鉴权类接口外都要带 </text><text class="mono">appid</text><text> 指定操作哪个应用。
        </text></view>
      </view>
    </template>

    <!-- 示例 -->
    <template v-else-if="tab === 'sample'">
      <view v-for="s in samples" :key="s.title" class="card">
        <view class="card-hd">
          <view class="card-title"><text>{{ s.title }}</text></view>
          <text class="tiny copy-btn" @click="copy(s.code)">复制</text>
        </view>
        <view class="code-block"><text>{{ s.code }}</text></view>
      </view>
    </template>

    <!-- 易错规则 -->
    <template v-else>
      <view class="card card-flat">
        <view v-for="(p, i) in pitfalls" :key="i" class="pit-item">
          <view class="pit-hd">
            <text class="pit-no mono">{{ pad2(i + 1) }}</text>
            <text class="pit-name">{{ p.scene }}</text>
          </view>
          <view class="pit-line">
            <text class="pit-tag ok">要这样</text>
            <text class="tiny">{{ p.right }}</text>
          </view>
          <view class="pit-line">
            <text class="pit-tag bad">别这样</text>
            <text class="tiny faint">{{ p.wrong }}</text>
          </view>
        </view>
      </view>
    </template>

    <view class="footer"><text>LYANXU RELAY · API REFERENCE</text></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { APP } from '@/config.js'
import { copy as _copy, toStr, toArr, toList, toBool, orText } from '@/utils/format.js'
import { USER_GROUPS, ADMIN_GROUPS, SAMPLES, PITFALLS, RULES } from '@/utils/apidocs.js'

function pad2(n) {
  return n < 10 ? '0' + n.toString() : n.toString()
}

/* R14：模板不能直接调用跨模块导入函数，本地薄包装 */
function copy(v) {
  _copy(v)
}

const BASE = APP.baseUrl
const tab = ref('user')
const keyword = ref('')

/**
 * 模板里要按字段名访问，所以把 apidocs.uts 的松散清单收成带类型的结构：
 * 分组 → { name, items }，接口条目字段动态，保留 UTSJSONObject 走索引取值。
 */

function splitList(s) {
  const out = []
  const raw = toStr(s)
  if (raw == '') return out
  const parts = raw.split(',')
  for (let i = 0; i < parts.length; i++) {
    const x = parts[i].trim()
    if (x != '') out.push(x)
  }
  return out
}

function adminList(s) {
  return splitList(s)
}

const userCount = computed(() => {
  const all = toArr(USER_GROUPS)
  let n = 0
  for (let i = 0; i < all.length; i++) {
    n += toArr(all[i]['items']).length
  }
  return n
})

const adminCount = computed(() => {
  const all = toList(ADMIN_GROUPS)
  let n = 0
  for (let i = 0; i < all.length; i++) {
    n += splitList(pairAt(all[i], 1)).length
  }
  return n
})

const kw = computed(() => keyword.value.toLowerCase())

function epHit(it, k) {
  if (toStr(it['name']).toLowerCase().indexOf(k) >= 0) return true
  if (toStr(it['desc']).toLowerCase().indexOf(k) >= 0) return true
  return toStr(it['in']).toLowerCase().indexOf(k) >= 0
}

const userGroupsFiltered = computed(() => {
  const all = toArr(USER_GROUPS)
  const k = kw.value
  const out = []
  for (let i = 0; i < all.length; i++) {
    const g = all[i]
    const items = toArr(g['items'])
    const picked = k == '' ? items : items.filter((it) => epHit(it, k))
    if (k != '' && picked.length == 0) continue
    out.push({ name: toStr(g['name']), items: picked })
  }
  return out
})

const adminGroupsFiltered = computed(() => {
  const all = toList(ADMIN_GROUPS)
  const k = kw.value
  const out = []
  for (let i = 0; i < all.length; i++) {
    const g = all[i]
    const names = splitList(pairAt(g, 1))
    const picked = k == '' ? names : names.filter((n) => n.toLowerCase().indexOf(k) >= 0)
    if (k != '' && picked.length == 0) continue
    out.push([pairAt(g, 0), picked.join(', ')])
  }
  return out
})

/** 点接口 → 弹出详情，可复制完整 curl */
function openEp(it) {
  const ep = toStr(it['name'])
  const url = BASE + '/api/' + ep
  const body = 'curl -X POST ' + url + ' \\\n  -d "' + orText(it['sample'], 'appid=demo0001') + '"'
  const lines = []
  lines.push('路径：/api/' + ep)
  lines.push('入参：' + toStr(it['in']))
  lines.push('出参：' + orText(it['out'], '—'))
  const desc = toStr(it['desc'])
  if (desc != '') lines.push(desc)
  if (toBool(it['key'])) lines.push('🔑 还需带 key（应用密钥）')
  uni.showModal({
    title: ep,
    content: lines.join('\n'),
    confirmText: '复制路径',
    cancelText: '关闭',
    success: (m) => {
      if (m.confirm) copy(url)
    },
  })
}

function openAdminEp(n) {
  const path = n.startsWith('/') ? n : '/admin/api/' + n
  uni.showModal({
    title: n,
    content: BASE + path + '\n\n鉴权：Authorization: Bearer <token>\n需要 appid（除鉴权类接口）',
    confirmText: '复制路径',
    cancelText: '关闭',
    success: (m) => {
      if (m.confirm) copy(BASE + path)
    },
  })
}

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
.base-card {
  background-color: #eaeef7;
  border-color: rgba(14, 181, 138, 0.4);
}

.base-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 12rpx 0;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.base-row:last-of-type {
  border-bottom: none;
}

.base-label {
  font-size: 23rpx;
  color: #9a9e90;
  width: 130rpx;
  flex-shrink: 0;
}

.base-val {
  flex: 1;
  font-size: 24rpx;
  color: #131a30;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.copy-ic {
  font-size: 21rpx;
  color: #0eb58a;
  padding-left: 12rpx;
  flex-shrink: 0;
}

.rule-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding: 14rpx 0;
  border-bottom: 1rpx dashed rgba(20, 22, 15, 0.06);
}

.rule-no {
  width: 44rpx;
  flex-shrink: 0;
  font-size: 22rpx;
  color: #0eb58a;
  font-weight: 600;
  line-height: 1.6;
}

.rule-t {
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.4;
}

.rule-d {
  margin-top: 4rpx;
  line-height: 1.7;
}

.search {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 18rpx;
}

.search .input {
  background-color: #eaeef7;
}

.clear {
  position: absolute;
  right: 22rpx;
  font-size: 22rpx;
  color: #9a9e90;
  padding: 8rpx;
}

.group {
  margin-bottom: 8rpx;
}

.group-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 6rpx 12rpx;
}

.group-name {
  position: relative;
  font-size: 25rpx;
  font-weight: 600;
  padding-left: 16rpx;
  color: #131a30;
}

.ep-item {
  padding: 20rpx 24rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.ep-top {
  align-items: center;
}

.ep-name {
  font-size: 26rpx;
  font-weight: 600;
  color: #131a30;
  letter-spacing: 0.3rpx;
}

.key-tag {
  font-size: 19rpx;
  flex-shrink: 0;
}

.ep-in {
  margin-top: 6rpx;
  color: #9a9e90;
}

.ep-desc {
  margin-top: 6rpx;
  color: #6b6f62;
  line-height: 1.6;
}

.chip-wrap {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}

.chip {
  font-size: 22rpx;
  padding: 8rpx 16rpx;
  border-radius: 0;
  background-color: #e7ebf4;
  border: 1rpx solid rgba(14, 181, 138, 0.4);
  color: #0eb58a;
}

.code-block {
  font-family: 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace;
  font-size: 21rpx;
  line-height: 1.75;
  color: #131a30;
  background-color: #e7ebf4;
  border: 1rpx solid rgba(20, 22, 15, 0.12);
  border-radius: 0;
  padding: 20rpx;
  white-space: pre-wrap;
  word-break: break-all;
}

.copy-btn {
  color: #0eb58a;
  padding: 4rpx 10rpx;
}

.pit-item {
  padding: 22rpx 24rpx;
  border-bottom: 1rpx solid rgba(20, 22, 15, 0.06);
}

.pit-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 10rpx;
}

.pit-no {
  font-size: 21rpx;
  color: #0eb58a;
  font-weight: 600;
}

.pit-name {
  font-size: 26rpx;
  font-weight: 600;
}

.pit-line {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding: 5rpx 0;
  line-height: 1.65;
}

.pit-tag {
  font-size: 19rpx;
  padding: 2rpx 8rpx;
  border-radius: 0;
  flex-shrink: 0;
  margin-top: 4rpx;
}

.pit-tag.ok {
  background-color: rgba(47, 107, 63, 0.08);
  color: #2f6b3f;
  border: 1rpx solid rgba(47, 107, 63, 0.45);
}

.pit-tag.bad {
  background-color: rgba(165, 31, 31, 0.08);
  color: #a51f1f;
  border: 1rpx solid rgba(165, 31, 31, 0.45);
}

.tip-card {
  background-color: #e7ebf4;
  border-color: rgba(20, 22, 15, 0.12);
}
</style>
