<template>
  <view class="page" :class="themeCls" >
    <view class="card card-flat">
      <view v-for="a in list" :key="a.id" class="li" @click="open(a)" hover-class="hov">
        <view class="avatar"><text>{{ initial(orText(a.nickname, toStr(a.username))) }}</text></view>
        <view class="grow">
          <view class="row" >
            <text class="li-title ellipsis" style="max-width: 50%">{{ orText(a.nickname, toStr(a.username)) }}</text>
            <text class="badge" :class="a.role === 'owner' ? 'badge-accent' : ''">
              {{ a.role === 'owner' ? 'OWNER' : 'SUPPORT' }}
            </text>
            <text v-if="a.status === 'disabled'" class="badge badge-danger">禁用</text>
          </view>
          <view class="li-sub"><text>{{ a.username }} · {{ orText(a.email, '未填邮箱') }}</text></view>
        </view>
        <text class="faint mono">›</text>
      </view>
    </view>

    <button v-if="owner" class="btn btn-primary btn-block" style="margin-top: 6rpx" @click="openNew">新建平台账号</button>
    <view v-else class="tiny faint" style="text-align: center; padding: 16rpx 0"><text>仅超级管理员可新建账号</text></view>

    <!-- 编辑面板 -->
    <view v-if="formOn" class="mask" @click="closeForm" hover-class="hov">
      <view class="sheet" @click.stop hover-class="hov">
        <view class="sheet-hd">
          <view class="sheet-title grow"><text>{{ form.id != '' ? '编辑账号' : '新建账号' }}</text></view>
          <text class="sheet-x mono" @click="closeForm">✕</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <view class="label"><text>账号</text></view>
            <input
              class="input"
              v-model="form.username"
              :disabled="form.id != ''"
              placeholder="3~64 位字母数字下划线"
              placeholder-class="placeholder"
            />
          </view>
          <view class="field">
            <view class="label"><text>昵称</text></view>
            <input class="input" v-model="form.nickname" placeholder="显示名" placeholder-class="placeholder" />
          </view>
          <view class="field">
            <view class="label"><text>邮箱</text></view>
            <input class="input" v-model="form.email" placeholder="选填" placeholder-class="placeholder" />
          </view>
          <view class="field">
            <view class="label"><text>{{ form.id != '' ? '新密码（留空不改）' : '密码' }}</text></view>
            <input class="input" v-model="form.password" password placeholder="至少 6 位" placeholder-class="placeholder" />
          </view>

          <view class="field" v-if="owner">
            <view class="label"><text>角色</text></view>
            <view class="row gap">
              <button
                class="btn btn-sm grow"
                :class="form.role === 'owner' ? 'btn-primary' : ''"
                @click="form.role = 'owner'"
              >
                超级管理员
              </button>
              <button
                class="btn btn-sm grow"
                :class="form.role === 'support' ? 'btn-primary' : ''"
                @click="form.role = 'support'"
              >
                运营
              </button>
            </view>
          </view>

          <view class="field" v-if="form.id != '' && owner">
            <view class="label"><text>状态</text></view>
            <button
              class="btn btn-block"
              :class="form.status === 'disabled' ? 'btn-danger' : ''"
              @click="form.status = form.status === 'disabled' ? 'active' : 'disabled'"
            >
              {{ form.status === 'disabled' ? '已禁用（点击启用）' : '正常（点击禁用）' }}
            </button>
          </view>

          <button class="btn btn-primary btn-block" style="margin-bottom: 14rpx" @click="save">保存</button>
          <button v-if="form.id != '' && owner && form.id !== myId" class="btn btn-danger btn-block" @click="remove">
            删除账号
          </button>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { themeCls, useNavTheme } from '@/utils/theme.js'
import { onLoad } from '@dcloudio/uni-app'
import {
  platformAdmins,
  platformAdminCreate,
  platformAdminUpdate,
  platformAdminDelete,
} from '@/utils/platform-api.js'
import { pstore, isOwner } from '@/utils/pstore.js'
import { confirm, toast, toStr as _toStr, toArr, toObj, orText as _orText, initial as _initial } from '@/utils/format.js'

function toStr(v) { return _toStr(v) }
function orText(v, def) { return _orText(v, def) }
function initial(v) { return _initial(v) }

/** 编辑表单字段固定，声明成类型后模板里可以直接 form.xxx */

const owner = computed(() => isOwner())
const myId = computed(() => {
  if (pstore.admin == null) return ''
  return toStr(toObj(pstore.admin)['id'])
})

const list = ref([])
const formOn = ref(false)
const form = reactive({
  id: '',
  username: '',
  nickname: '',
  email: '',
  password: '',
  role: 'support',
  status: 'active',
})

async function load() {
  try {
    const r = await platformAdmins()
    list.value = toArr(r['list'])
  } catch (e) {}
}

function closeForm() {
  formOn.value = false
}

function open(a) {
  form.id = toStr(a['id'])
  form.username = toStr(a['username'])
  form.nickname = toStr(a['nickname'])
  form.email = toStr(a['email'])
  form.password = ''
  form.role = toStr(a['role'])
  form.status = toStr(a['status'])
  formOn.value = true
}

function openNew() {
  form.id = ''
  form.username = ''
  form.nickname = ''
  form.email = ''
  form.password = ''
  form.role = 'support'
  form.status = 'active'
  formOn.value = true
}

async function save() {
  if (form.id == '' && (form.username.trim() == '' || form.password.length < 6)) return toast('账号必填，密码至少 6 位')
  try {
    if (form.id != '') {
      const p = { id: form.id, nickname: form.nickname, email: form.email }
      if (form.password != '') p['password'] = form.password
      if (owner.value) {
        p['role'] = form.role
        p['status'] = form.status
      }
      await platformAdminUpdate(p)
    } else {
      await platformAdminCreate({
        username: form.username.trim(),
        password: form.password,
        nickname: form.nickname,
        email: form.email,
        role: form.role,
      })
    }
    toast('已保存')
    closeForm()
    await load()
  } catch (e) {}
}

async function remove() {
  if (!(await confirm(`删除平台账号 ${form.username}？`, '危险操作'))) return
  try {
    await platformAdminDelete(form.id)
    toast('已删除')
    closeForm()
    await load()
  } catch (e) {}
}

onLoad((_o) => {
  load()
})

/* 进入页面同步原生导航栏配色（暗色下切页不会弹回浅色） */
useNavTheme()
</script>

<style>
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
  max-height: 0;
  background-color: #eaeef7;
  border-top: 3rpx solid #0eb58a;
  display: flex;
  flex-direction: column;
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
</style>
