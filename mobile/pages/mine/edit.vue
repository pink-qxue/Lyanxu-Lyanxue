<template>
  <view class="page">
    <!-- 昵称 -->
    <view class="card">
      <view class="card-hd"><view class="card-title">昵称</view></view>
      <view class="row" style="gap: 16rpx">
        <input class="input grow" v-model.trim="form.name" placeholder="显示名称" placeholder-class="placeholder" />
        <button class="btn btn-sm" style="width: 140rpx" @click="saveName">保存</button>
      </view>
    </view>

    <!-- QQ -->
    <view class="card">
      <view class="card-hd"><view class="card-title">QQ</view></view>
      <view class="row" style="gap: 16rpx">
        <input class="input grow" v-model.trim="form.qq" type="number" placeholder="5-15 位数字" placeholder-class="placeholder" />
        <button class="btn btn-sm" style="width: 140rpx" @click="saveQQ">保存</button>
      </view>
    </view>

    <!-- 签名 -->
    <view class="card">
      <view class="card-hd">
        <view class="card-title">个性签名</view>
        <text class="tiny faint mono">{{ form.autograph.length }}/200</text>
      </view>
      <textarea class="textarea" v-model="form.autograph" placeholder="一句话介绍自己" placeholder-class="placeholder" maxlength="200" />
      <button class="btn btn-block" style="margin-top: 18rpx" @click="saveAutograph">保存签名</button>
    </view>

    <!-- 邮箱 -->
    <view class="card">
      <view class="card-hd">
        <view class="card-title">绑定邮箱</view>
        <text class="tiny faint mono">{{ profile ? profile.email || '未绑定' : '' }}</text>
      </view>
      <view class="field">
        <input class="input" v-model.trim="form.email" placeholder="新邮箱地址" placeholder-class="placeholder" />
      </view>
      <view class="row" style="gap: 16rpx">
        <input class="input grow" v-model.trim="form.code" placeholder="验证码（发到当前邮箱）" placeholder-class="placeholder" />
        <button class="btn btn-sm" style="width: 190rpx" :class="{ 'btn-disabled': sending }" :disabled="sending" @click="sendCode">
          {{ sending ? '发送中' : '发送验证码' }}
        </button>
      </view>
      <button class="btn btn-primary btn-block" style="margin-top: 18rpx" @click="saveEmail">确认修改邮箱</button>
      <view class="tiny faint" style="margin-top: 12rpx">需先向当前邮箱发送验证码；若站长未配置 SMTP，请联系站长直接改。</view>
    </view>

    <!-- 密码 -->
    <view class="card">
      <view class="card-hd"><view class="card-title">修改密码</view></view>
      <view class="field">
        <view class="label">原密码</view>
        <input class="input" v-model.trim="form.oldPass" password placeholder="当前密码" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label">新密码</view>
        <input class="input" v-model.trim="form.newPass" password placeholder="至少 6 位" placeholder-class="placeholder" />
      </view>
      <view class="field">
        <view class="label">确认新密码</view>
        <input class="input" v-model.trim="form.newPass2" password placeholder="再输入一次" placeholder-class="placeholder" />
      </view>
      <button class="btn btn-primary btn-block" @click="savePass">修改密码</button>
    </view>
  </view>
</template>

<script setup>
import { reactive, computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { request } from '@/utils/request.js'
import { store, saveProfile } from '@/utils/store.js'
import { refreshProfile } from '@/utils/api.js'
import { toastOk, confirm } from '@/utils/format.js'

const profile = computed(() => store.profile)

const form = reactive({
  name: '',
  qq: '',
  autograph: '',
  email: '',
  code: '',
  oldPass: '',
  newPass: '',
  newPass2: '',
})

const sending = ref(false)

onLoad(() => {
  if (!profile.value) {
    uni.redirectTo({ url: '/pages/login/login' })
    return
  }
  form.name = profile.value.name || ''
  form.qq = profile.value.qq || ''
  form.autograph = profile.value.autograph || ''
  form.email = ''
  form.oldPass = profile.value.pass || ''
})

async function saveName() {
  if (!form.name) return uni.showToast({ title: '昵称不能为空', icon: 'none' })
  try {
    await request('/api/user_modify_name', { name: form.name }, { loading: true })
    saveProfile({ name: form.name })
    toastOk('已保存')
  } catch (e) {}
}

async function saveQQ() {
  try {
    await request('/api/user_modify_QQ', { QQ: form.qq }, { loading: true })
    saveProfile({ qq: form.qq })
    toastOk('已保存')
  } catch (e) {}
}

async function saveAutograph() {
  try {
    await request('/api/user_modify_autograph', { autograph: form.autograph }, { loading: true })
    saveProfile({ autograph: form.autograph })
    toastOk('已保存')
  } catch (e) {}
}

async function sendCode() {
  sending.value = true
  try {
    await request('/api/user_modify_code', {}, { loading: true, loadingText: '发送中' })
    toastOk('验证码已发送到当前邮箱')
  } catch (e) {
  } finally {
    sending.value = false
  }
}

async function saveEmail() {
  if (!form.email) return uni.showToast({ title: '请填写新邮箱', icon: 'none' })
  if (!form.code) return uni.showToast({ title: '请填写验证码', icon: 'none' })
  try {
    await request('/api/user_modify_email', { email: form.email, code: form.code }, { loading: true })
    saveProfile({ email: form.email })
    form.code = ''
    toastOk('邮箱已更新')
    await refreshProfile()
  } catch (e) {}
}

async function savePass() {
  if (form.newPass.length < 6) return uni.showToast({ title: '新密码不能少于 6 位', icon: 'none' })
  if (form.newPass !== form.newPass2) return uni.showToast({ title: '两次新密码不一致', icon: 'none' })
  const ok = await confirm('修改后需要用新密码重新登录，继续？', '修改密码')
  if (!ok) return

  try {
    await request(
      '/api/user_modify_pass',
      { user: profile.value.username, pass: form.oldPass, password: form.newPass },
      { auth: false, loading: true },
    )
    saveProfile({ pass: form.newPass })
    form.oldPass = form.newPass
    form.newPass = ''
    form.newPass2 = ''
    toastOk('密码已修改')
  } catch (e) {}
}
</script>
