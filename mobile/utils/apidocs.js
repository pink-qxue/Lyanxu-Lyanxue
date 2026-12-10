/**
 * 接口文档数据源（移动端）
 *
 * 与 web/src/views/ApiDocs.vue 保持同一份清单，改动时两边同步。
 * 用户侧接口路径统一为 /api/<name>，管理侧为 /admin/api/<name>。
 */

/** 接口约定 */
export const RULES = [
  {
    t: '干净路径',
    d: '统一 Node 风格 /api/xxx 或 /admin/api/xxx，只走一条干净路径。GET / POST 都接受。',
  },
  {
    t: '表单编码',
    d: '必须发 application/x-www-form-urlencoded（等价 PHP 的 $_REQUEST），JSON 不保证兼容。',
  },
  {
    t: 'code 是字符串',
    d: "'1' 成功 / '-1' 失败 / '0' 功能关闭 / '-2' 封禁。布尔用 'true'/'false'，时间是秒级整数。",
  },
]

/** 用户侧（客户端调用） */
export const USER_GROUPS = [
  {
    name: '公告 / 更新 / 统计',
    items: [
      { name: 'notice_obtain', in: 'user, appid', out: 'content', desc: '取最新公告', sample: 'user=admin&appid=demo0001' },
      {
        name: 'update_obtain',
        in: 'user, appid',
        out: 'edition, link, content',
        desc: '取 is_latest 版本',
        sample: 'user=admin&appid=demo0001',
      },
      {
        name: 'app_check_update',
        in: 'appid, version, version_code, platform',
        out: 'has_update, latest, latest_code, force, min_code, link, content',
        desc: '检测更新：比 version_code；说明写 [min:1.1.0] 即强制更新，[platform:android] 限定平台',
        sample: 'appid=demo0001&version=1.0.0&version_code=100&platform=android',
      },
      {
        name: 'statistics_obtain',
        in: 'user, appid',
        out: 'user, up, monthstart, daystart, monthlyregistration, dayregister, sign',
        desc: '统计概览',
        sample: 'user=admin&appid=demo0001',
      },
      { name: 'statistics_add', in: 'user, appid', out: '-', desc: '上报一次启动', sample: 'user=admin&appid=demo0001' },
      {
        name: 'statistics_details',
        in: 'user, appid, type',
        out: 'list[{time,data}]',
        desc: 'type: monthstart/daystart/monthlyregistration/dayregister/sign',
        sample: 'user=admin&appid=demo0001&type=monthstart',
      },
      {
        name: 'email_send',
        in: 'user, appid, email, title, content',
        out: '-',
        desc: '用应用的发信配置发信',
        sample: 'user=admin&appid=demo0001&email=a@b.com&title=hi&content=hello',
      },
    ],
  },
  {
    name: '用户系统',
    items: [
      {
        name: 'user_obtain_code',
        in: 'user, appid, email',
        out: '-',
        desc: '发送 6 位注册验证码（10 分钟有效）',
        sample: 'user=admin&appid=demo0001&email=a@b.com',
      },
      {
        name: 'user_api_register',
        in: 'backstage, appid, user, pass, QQ, name, email, code',
        out: '-',
        desc: '注册',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&name=汤姆',
      },
      {
        name: 'user_retrieve_email',
        in: 'backstage, appid, email',
        out: '-',
        desc: '按邮箱重置随机密码并发信',
        sample: 'backstage=admin&appid=demo0001&email=a@b.com',
      },
      {
        name: 'user_api_land',
        in: 'backstage, appid, user, pass',
        out: 'name, QQ, email, coin, autograph, sign, time, vip, viptime',
        desc: '登录',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456',
      },
      {
        name: 'user_obtain_list',
        in: 'user, pass, appid（站长凭据）',
        out: 'list',
        desc: '终端用户列表',
        sample: 'user=admin&pass=admin123&appid=demo0001',
      },
      {
        name: 'user_modify_pass',
        in: 'backstage, appid, user, pass, password',
        out: '-',
        desc: 'pass=原密码，password=新密码',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&password=654321',
      },
      {
        name: 'user_modify_name',
        in: 'backstage, appid, user, pass, name',
        out: '-',
        desc: '改昵称',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&name=新名字',
      },
      {
        name: 'user_modify_QQ',
        in: 'backstage, appid, user, pass, QQ',
        out: '-',
        desc: '改 QQ',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&QQ=10001',
      },
      {
        name: 'user_modify_autograph',
        in: 'backstage, appid, user, pass, autograph',
        out: '-',
        desc: '签名 ≤200 字',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&autograph=你好',
      },
      {
        name: 'user_modify_code',
        in: 'backstage, appid, user, pass',
        out: '-',
        desc: '给当前邮箱发验证码',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456',
      },
      {
        name: 'user_modify_email',
        in: 'backstage, appid, user, pass, email, code',
        out: '-',
        desc: '验码后改邮箱',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&email=a@b.com&code=123456',
      },
      {
        name: 'user_change_email',
        in: 'backstage, appid, user, pass, email',
        out: '-',
        desc: '免验证码改邮箱（原版保留）',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&email=a@b.com',
      },
      {
        name: 'user_api_sign',
        in: 'backstage, appid, user, pass',
        out: 'coin',
        desc: '签到',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456',
      },
      {
        name: 'user_api_coin',
        key: true,
        in: 'backstage, password, appid, user, type, value',
        out: 'coin',
        desc: 'type: plus 增加 / reduce 扣除',
        sample: 'backstage=admin&password=admin123&appid=demo0001&user=tom&type=plus&value=100&key=密钥',
      },
      {
        name: 'user_pening_vip',
        key: true,
        in: 'backstage, appid, user, type, pay, value',
        out: 'vip, viptime',
        desc: 'type: plus/reduce；pay: y/m/d/h',
        sample: 'backstage=admin&appid=demo0001&user=tom&type=plus&pay=d&value=30&key=密钥',
      },
      {
        name: 'user_api_delete',
        key: true,
        in: 'backstage, password, appid, user',
        out: '-',
        desc: '删用户及其金币流水、订单',
        sample: 'backstage=admin&password=admin123&appid=demo0001&user=tom&key=密钥',
      },
      {
        name: 'user_judge_vip',
        in: 'backstage, appid, user, pass',
        out: 'vip, viptime',
        desc: "vip: 'true' / 'false'",
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456',
      },
    ],
  },
  {
    name: '卡密',
    items: [
      {
        name: 'dense_api_use',
        in: 'backstage, appid, user, pass, dense',
        out: 'coin / viptime',
        desc: '兑换卡密（条件更新防双花）',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&dense=ABCD-1234',
      },
      {
        name: 'dense_api_judge',
        in: 'user, appid, type',
        out: '-',
        desc: "有可用卡密 code:'1'，无则 '0'",
        sample: 'user=admin&appid=demo0001&type=coin',
      },
      {
        name: 'dense_api_query',
        key: true,
        in: 'user, appid, key, type',
        out: 'name, dense',
        desc: '随机取一张未使用卡密',
        sample: 'user=admin&appid=demo0001&key=密钥&type=coin',
      },
    ],
  },
  {
    name: '商城',
    items: [
      { name: 'shop_api_list', in: 'user, appid', out: 'list', desc: '只返回 on_sale', sample: 'user=admin&appid=demo0001' },
      {
        name: 'shop_api_details',
        in: 'user, appid, id',
        out: '商品字段',
        desc: '商品详情',
        sample: 'user=admin&appid=demo0001&id=商品ID',
      },
      {
        name: 'shop_api_search',
        in: 'user, appid, keyword',
        out: 'list',
        desc: '名称/介绍模糊匹配',
        sample: 'user=admin&appid=demo0001&keyword=会员',
      },
      {
        name: 'shop_api_buy',
        in: 'backstage, appid, user, pass, id',
        out: 'type, coin, paid, content / days',
        desc: '单事务 + 扣库存 + 会员折扣',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&id=商品ID',
      },
    ],
  },
  {
    name: '文档',
    items: [
      {
        name: 'file_api_establish',
        in: 'user, pass, appid, title, content',
        out: 'id',
        desc: '新建文档',
        sample: 'user=admin&pass=admin123&appid=demo0001&title=帮助&content=...',
      },
      {
        name: 'dense_obtain_list',
        in: 'user, pass, appid',
        out: 'list',
        desc: '文档列表（历史命名）',
        sample: 'user=admin&pass=admin123&appid=demo0001',
      },
      {
        name: 'file_api_modify',
        in: 'user, pass, appid, id, title, content',
        out: '-',
        desc: '修改文档',
        sample: 'user=admin&pass=admin123&appid=demo0001&id=文档ID&title=新&content=...',
      },
      {
        name: 'file_api_delete',
        key: true,
        in: 'user, pass, appid, key, id',
        out: '-',
        desc: '删除文档',
        sample: 'user=admin&pass=admin123&appid=demo0001&key=密钥&id=文档ID',
      },
      {
        name: 'file_api_query',
        in: 'user, appid, id',
        out: 'title, content, time, modify',
        desc: '查询单篇',
        sample: 'user=admin&appid=demo0001&id=文档ID',
      },
    ],
  },
  {
    name: '反馈',
    items: [
      {
        name: 'feedback_api_send',
        in: 'backstage, appid, user, pass, content',
        out: '-',
        desc: '提交反馈',
        sample: 'backstage=admin&appid=demo0001&user=tom&pass=123456&content=有个bug',
      },
      {
        name: 'feedback_api_list',
        in: 'user, pass, appid',
        out: 'list',
        desc: '站长看全部 / 用户看自己的',
        sample: 'user=admin&pass=admin123&appid=demo0001',
      },
      {
        name: 'feedback_api_delete',
        in: 'user, pass, appid, id',
        out: '-',
        desc: '删单条',
        sample: 'user=admin&pass=admin123&appid=demo0001&id=反馈ID',
      },
      {
        name: 'feedback_whole_delete',
        in: 'user, pass, appid',
        out: '-',
        desc: '清空反馈',
        sample: 'user=admin&pass=admin123&appid=demo0001',
      },
    ],
  },
]

/** 管理侧（/admin/api/） */
export const ADMIN_GROUPS = [
  ['鉴权', 'login, register, me, logout, password, email'],
  ['应用', 'apps_list, api_create, api_delete, api_secret_reset, modify_api_name'],
  [
    '用户',
    'user_list, user_search, user_query_details, user_api_row, user_api, user_vip, user_api_ban, user_api_coin, user_api_delete, user_whole_delete',
  ],
  ['商品', 'shop_obtain_list, shop_obtain_details, shop_api_establish, shop_api_modify, shop_api_delete, shop_whole_delete, shop_order_list'],
  ['卡密', 'dense_api_establish, dense_obtain_list, dense_api_delete, dense_whole_delete'],
  ['文档', 'file_obtain_list, file_api_establish, file_api_modify, file_api_delete, file_whole_delete'],
  ['反馈', 'feedback_api_list, feedback_reply, feedback_api_delete, feedback_whole_delete'],
  ['内容', 'notice_list, notice_release, notice_delete, release_list, update_release'],
  ['源码', 'source_upload, source_list, source_adopt, source_no'],
  ['统计', 'statistics_obtain, statistics_details'],
  ['邮件', 'email_send'],
  ['支付', 'pay_create, pay_mock, pay_orders'],
]

/** 调用示例 */
export const SAMPLES = [
  {
    title: '用户登录',
    code: `curl -X POST http://cloud.lyanxu.cn:106/api/user_api_land \\
  -d "backstage=admin&appid=demo0001&user=tom&pass=123456"

# 响应（code 是字符串，不是数字）
{"code":"1","msg":"登录成功","name":"汤姆","coin":110}

# 功能关闭
{"code":"0","msg":"注册功能已关闭"}

# 封禁
{"code":"-2","msg":"账号已被封禁","bantime":1794814396}`,
  },
  {
    title: '检测更新',
    code: `curl -X POST http://cloud.lyanxu.cn:106/api/app_check_update \\
  -d "appid=demo0001&version=1.0.0&version_code=100&platform=android"

# 有新版本
{"code":"1","has_update":"true","latest":"1.2.0","latest_code":1002000,
 "force":"false","link":"https://.../app.apk","content":"修复若干问题"}

# 已是最新
{"code":"1","has_update":"false"}`,
  },
  {
    title: '管理端（Bearer）',
    code: `# 1. 登录拿 token
curl -X POST http://cloud.lyanxu.cn:106/admin/api/login \\
  -d "username=admin&password=admin123"

# 2. 带上 token 调管理接口
curl -X POST http://cloud.lyanxu.cn:106/admin/api/user_list \\
  -H "Authorization: Bearer <token>" \\
  -d "appid=demo0001&page=1&limit=20"`,
  },
]

/** 易错规则 */
export const PITFALLS = [
  {
    scene: '卡密兑换',
    right: "条件更新 WHERE id=? AND status='unused' + 判断影响行数",
    wrong: '先 select 再 update（并发双花）',
  },
  {
    scene: '扣库存',
    right: '条件更新 stock > 0 OR stock = -1，-1 不递减',
    wrong: '先查库存再扣（超卖）',
  },
  {
    scene: '金币变动',
    right: 'SET coin = coin + ?，扣款带 coin >= ?',
    wrong: '读出余额算好再写回',
  },
  {
    scene: '支付回调',
    right: "只更新 status='pending' 的订单，再发货",
    wrong: '不判断状态直接发货（重复到账）',
  },
  {
    scene: '会员折扣',
    right: '先 floor，有价商品最低 1 金币',
    wrong: '直接乘折扣（1 金币商品变 0 元）',
  },
  {
    scene: '功能关闭',
    right: "返回 code:'0' + 应用配置里的文案",
    wrong: "返回 '-1' 或写死提示",
  },
  {
    scene: '按天统计',
    right: '本地时区 YYYY-MM-DD',
    wrong: 'toISOString()（UTC+8 下整体偏一天）',
  },
  {
    scene: '站长会员',
    right: '只看 admin.vip_expires_at',
    wrong: '和终端用户会员混用',
  },
]
