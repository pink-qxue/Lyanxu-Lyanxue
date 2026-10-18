import { request } from '@/utils/request.js'
import { store, saveProfile, isLogin, clearProfile } from '@/utils/store.js'

/**
 * 用本地保存的账号密码重新拉一次用户资料（金币 / 会员 / 签到状态）
 * 因为接口没有 token，登录态就是账号密码，所以每次刷新资料等价于重新登录一次。
 */
export async function refreshProfile(silent = true) {
  if (!isLogin()) return null
  try {
    const r = await request(
      '/api/user_api_land',
      { user: store.profile.username, pass: store.profile.pass },
      { auth: false, silent },
    )
    saveProfile({
      name: r.name,
      coin: r.coin,
      vip: r.vip,
      viptime: r.viptime,
      email: r.email,
      qq: r.QQ,
      autograph: r.autograph,
      sign: r.sign,
      join: r.time,
    })
    return r
  } catch (e) {
    if (/账号或密码/.test(e?.msg || '')) clearProfile()
    return null
  }
}

/** 登录：成功后写入本地 */
export async function login(username, password) {
  const r = await request(
    '/api/user_api_land',
    { user: username, pass: password },
    { auth: false, loading: true, loadingText: '登录中' },
  )
  saveProfile({
    username,
    pass: password,
    name: r.name,
    coin: r.coin,
    vip: r.vip,
    viptime: r.viptime,
    email: r.email,
    qq: r.QQ,
    autograph: r.autograph,
    sign: r.sign,
    join: r.time,
  })
  return r
}
