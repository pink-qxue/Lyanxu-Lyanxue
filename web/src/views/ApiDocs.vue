<script setup>
import { ref, computed } from 'vue'

const tab = ref('user')

// 线上请求基址（换域名时改这一处即可）
const BASE = 'http://cloud.lyanxu.cn:106'

const userGroups = [
  {
    name: '公告 / 更新 / 统计',
    items: [
      ['notice_obtain', 'user, appid', 'content', '取最新公告'],
      ['update_obtain', 'user, appid', 'edition, link, content', '取 is_latest 版本'],
      [
        'app_check_update',
        'user, appid, version, version_code, platform',
        'has_update, latest, latest_code, current, current_code, force, min_code, link, content, published',
        '检测更新：比 version_code；说明里写 [min:1.1.0] 即强制更新，[platform:android] 限定平台',
      ],
      ['statistics_obtain', 'user, appid', 'user, up, monthstart, daystart, monthlyregistration, dayregister, sign', '统计概览'],
      ['statistics_add', 'user, appid', '-', '上报一次启动'],
      ['statistics_details', 'user, appid, type', 'list[{time,data}]', 'type: monthstart/daystart/monthlyregistration/dayregister/sign'],
      ['email_send', 'user, appid, email, title, content', '-', '用应用的发信配置发信'],
    ],
  },
  {
    name: '用户系统',
    items: [
      ['user_obtain_code', 'user, appid, email', '-', '发送 6 位注册验证码（10 分钟）'],
      ['user_api_register', 'backstage, appid, user, pass, QQ, name, email, code', '-', '注册'],
      ['user_retrieve_email', 'backstage, appid, email', '-', '按邮箱重置随机密码并发信'],
      ['user_api_land', 'backstage, appid, user, pass', 'name, QQ, email, coin, autograph, sign, time, vip, viptime', '登录'],
      ['user_obtain_list', 'user, pass, appid（站长凭据）', 'list', '终端用户列表'],
      ['user_modify_pass', 'backstage, appid, user, pass, password', '-', 'pass=原密码，password=新密码'],
      ['user_modify_name', 'backstage, appid, user, pass, name', '-', '改昵称'],
      ['user_modify_QQ', 'backstage, appid, user, pass, QQ', '-', '改 QQ'],
      ['user_modify_autograph', 'backstage, appid, user, pass, autograph', '-', '签名 ≤200 字'],
      ['user_modify_code', 'backstage, appid, user, pass', '-', '给当前邮箱发验证码'],
      ['user_modify_email', 'backstage, appid, user, pass, email, code', '-', '验码后改邮箱'],
      ['user_change_email', 'backstage, appid, user, pass, email', '-', '免验证码改邮箱（原版保留）'],
      ['user_api_sign', 'backstage, appid, user, pass', 'coin', '签到'],
      ['user_api_coin 🔑', 'backstage, password, appid, user, type, value', 'coin', 'type: plus/reduce'],
      ['user_pening_vip 🔑', 'backstage, appid, user, type, pay, value', 'vip, viptime', 'pay: y/m/d/h'],
      ['user_api_delete 🔑', 'backstage, password, appid, user', '-', '删用户及其流水订单'],
      ['user_judge_vip', 'backstage, appid, user, pass', 'vip, viptime', "vip: 'true' / 'false'"],
    ],
  },
  {
    name: '卡密',
    items: [
      ['dense_api_use', 'backstage, appid, user, pass, dense', 'coin / viptime', '条件更新防双花'],
      ['dense_api_judge', 'user, appid, type', '-', "有可用卡密 code:'1'，无则 '0'"],
      ['dense_api_query 🔑', 'user, appid, key, type', 'name, dense', '随机取一张未使用卡密'],
    ],
  },
  {
    name: '商城',
    items: [
      ['shop_api_list', 'user, appid', 'list', '只返回 on_sale'],
      ['shop_api_details', 'user, appid, id', '商品字段', '详情'],
      ['shop_api_search', 'user, appid, keyword', 'list', '名称/介绍模糊匹配'],
      ['shop_api_buy', 'backstage, appid, user, pass, id', 'type, coin, paid, content / days', '单事务 + 扣库存 + 会员折扣'],
    ],
  },
  {
    name: '文档',
    items: [
      ['file_api_establish', 'user, pass, appid, title, content', 'id', '新建'],
      ['dense_obtain_list', 'user, pass, appid', 'list', '文档列表（历史命名）'],
      ['file_api_modify', 'user, pass, appid, id, title, content', '-', '修改'],
      ['file_api_delete 🔑', 'user, pass, appid, key, id', '-', '删除'],
      ['file_api_query', 'user, appid, id', 'title, content, time, modify', '查询'],
    ],
  },
  {
    name: '反馈',
    items: [
      ['feedback_api_send', 'backstage, appid, user, pass, content', '-', '提交'],
      ['feedback_api_list', 'user, pass, appid', 'list', '站长看全部 / 用户看自己的'],
      ['feedback_api_delete', 'user, pass, appid, id', '-', '删单条'],
      ['feedback_whole_delete', 'user, pass, appid', '-', '清空'],
    ],
  },
]

const adminGroups = [
  ['鉴权', 'login, register, me, logout, password, email'],
  ['应用', 'apps_list, api_create, api_delete, api_secret_reset, modify_api_name, modify_api_login, modify_api_register, modify_api_registerjb, modify_api_registervip, modify_api_sign, modify_api_signjb, modify_api_shop, modify_api_email'],
  ['用户', 'user_list, user_search, user_query_details, user_api_row, user_api, user_vip, user_api_ban, user_api_coin, user_api_delete, user_whole_delete'],
  ['商品', 'shop_obtain_list, shop_api_establish, shop_api_modify, shop_api_delete, shop_whole_delete, shop_order_list'],
  ['卡密', 'dense_api_establish, dense_obtain_list, dense_api_delete, dense_whole_delete'],
  ['文档', 'file_obtain_list, file_api_establish, file_api_modify, file_api_delete, file_whole_delete'],
  ['反馈', 'feedback_api_list, feedback_reply, feedback_api_delete, feedback_whole_delete'],
  ['内容', 'notice_list, notice_release, notice_delete, release_list, update_release'],
  ['源码', 'source_upload, source_list, source_adopt, source_no'],
  ['统计', 'statistics_obtain, statistics_details'],
  ['支付', 'pay_create, pay_mock, pay_orders, /pay/notify_url'],
]

const adminPath = (n) => (n.startsWith('/') ? n : `/admin/api/${n}`)
const adminList = (s) => s.split(', ')

const pathOf = (name) => `/api/${name.replace(/\s*🔑$/, '')}`
const needKey = (name) => name.includes('🔑')

const curl = computed(
  () => `curl -X POST ${BASE}/api/user_api_land \\
  -d "backstage=admin&appid=demo0001&user=tester&pass=123456"

# 响应（code 是字符串，不是数字）
{"code":"1","msg":"登录成功","name":"测试用户","coin":110,...}

# 功能关闭
{"code":"0","msg":"注册功能已关闭"}

# 封禁
{"code":"-2","msg":"账号已被封禁","bantime":1794814396}`,
)
</script>

<template>
  <div class="card">
    <div class="card-head"><h2>请求基址</h2></div>
    <div class="grid grid-3">
      <div>
        <div class="small muted" style="margin-bottom:4px">线上域名</div>
        <div class="mono" style="font-size:13px">{{ BASE }}</div>
      </div>
      <div>
        <div class="small muted" style="margin-bottom:4px">用户侧接口</div>
        <div class="mono" style="font-size:13px">{{ BASE }}/api/接口名</div>
      </div>
      <div>
        <div class="small muted" style="margin-bottom:4px">管理侧接口</div>
        <div class="mono" style="font-size:13px">{{ BASE }}/admin/api/接口名</div>
      </div>
    </div>
    <p class="small muted" style="margin:10px 0 0">
      在原 App 里把服务器地址填成 <span class="mono">{{ BASE }}</span> 即可，末尾不要带斜杠。
    </p>
  </div>

  <div class="card">
    <div class="card-head"><h2>接口约定</h2></div>
    <div class="grid grid-3">
      <div>
        <div style="font-weight:600;margin-bottom:4px">1. 干净路径</div>
        <p class="small muted" style="margin:0">统一 Node 风格：<span class="mono">/api/xxx</span>，只走一条干净路径。GET / POST 都接受。</p>
      </div>
      <div>
        <div style="font-weight:600;margin-bottom:4px">2. 表单编码</div>
        <p class="small muted" style="margin:0">必须发 <span class="mono">application/x-www-form-urlencoded</span>（等价 PHP 的 $_REQUEST），JSON 不保证兼容。</p>
      </div>
      <div>
        <div style="font-weight:600;margin-bottom:4px">3. code 是字符串</div>
        <p class="small muted" style="margin:0"><span class="mono">'1'</span> 成功 / <span class="mono">'-1'</span> 失败 / <span class="mono">'0'</span> 功能关闭 / <span class="mono">'-2'</span> 封禁。布尔用 'true'/'false'，时间是秒级整数。</p>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="tabs">
      <button :class="{ on: tab === 'user' }" @click="tab = 'user'">用户侧 39 个</button>
      <button :class="{ on: tab === 'admin' }" @click="tab = 'admin'">管理侧</button>
      <button :class="{ on: tab === 'sample' }" @click="tab = 'sample'">调用示例</button>
      <button :class="{ on: tab === 'rules' }" @click="tab = 'rules'">易错规则</button>
    </div>

    <template v-if="tab === 'user'">
      <div v-for="g in userGroups" :key="g.name" style="margin-bottom:22px">
        <h3 style="font-size:13.5px;margin:0 0 8px">{{ g.name }}</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th style="width:210px">接口</th><th>入参</th><th>额外出参</th><th>说明</th></tr></thead>
            <tbody>
              <tr v-for="it in g.items" :key="it[0]">
                <td class="mono">{{ pathOf(it[0]) }} <span v-if="needKey(it[0])">🔑</span></td>
                <td class="small muted">{{ it[1] }}</td>
                <td class="small muted">{{ it[2] }}</td>
                <td class="small">{{ it[3] }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p class="small muted">🔑 = 还需带 <span class="mono">key</span>（应用密钥）。所有接口都必填 <span class="mono">appid</span>。</p>
    </template>

    <template v-else-if="tab === 'admin'">
      <div class="table-wrap">
        <table>
          <thead><tr><th style="width:100px">域</th><th>接口路径</th></tr></thead>
          <tbody>
            <tr v-for="g in adminGroups" :key="g[0]">
              <td>{{ g[0] }}</td>
              <td class="mono small">
                <span v-for="n in adminList(g[1])" :key="n" class="ep">{{ adminPath(n) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="small muted" style="margin-bottom:0">
        鉴权两种：Web 端用 <span class="mono">Authorization: Bearer &lt;token&gt;</span>；兼容安卓管理端的 <span class="mono">backstage + password</span>。
        除鉴权类接口外都要带 <span class="mono">appid</span> 指定操作哪个应用。
      </p>
    </template>

    <template v-else-if="tab === 'sample'">
      <div class="code-block">{{ curl }}</div>
      <p class="small muted">
        完整地址 = <span class="mono">{{ BASE }}</span> + 路径，例如 <span class="mono">{{ BASE }}/api/user_api_land</span>。
      </p>
    </template>

    <template v-else>
      <div class="table-wrap">
        <table>
          <thead><tr><th style="width:190px">场景</th><th>必须这么做</th><th>别这么做</th></tr></thead>
          <tbody>
            <tr><td>卡密兑换</td><td>条件更新 <span class="mono">WHERE id=? AND status='unused'</span> + 判断影响行数</td><td>先 select 再 update（并发双花）</td></tr>
            <tr><td>扣库存</td><td>条件更新 <span class="mono">stock &gt; 0 OR stock = -1</span>，-1 不递减</td><td>先查库存再扣（超卖）</td></tr>
            <tr><td>金币变动</td><td><span class="mono">SET coin = coin + ?</span>，扣款带 <span class="mono">coin &gt;= ?</span></td><td>读出余额算好再写回</td></tr>
            <tr><td>支付回调</td><td>只更新 <span class="mono">status='pending'</span> 的订单，再发货</td><td>不判断状态直接发货（重复到账）</td></tr>
            <tr><td>会员折扣</td><td>先 floor，有价商品最低 1 金币</td><td>直接乘折扣（1 金币商品变 0 元）</td></tr>
            <tr><td>功能关闭</td><td>返回 <span class="mono">code:'0'</span> + 应用配置里的文案</td><td>返回 '-1' 或写死提示</td></tr>
            <tr><td>按天统计</td><td>本地时区 YYYY-MM-DD</td><td>toISOString()（UTC+8 下整体偏一天）</td></tr>
            <tr><td>站长会员</td><td>只看 admin.vip_expires_at</td><td>和终端用户会员混用</td></tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<style scoped>
.ep {
  display: inline-block;
  margin: 0 6px 4px 0;
  padding: 1px 6px;
  border-radius: 0;
  border: 1px solid var(--sig-line);
  background: var(--sig-soft);
  color: var(--sig);
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
</style>
