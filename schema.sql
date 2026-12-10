-- ===================================================================
-- 澜枢涟雪云 · Node 重写版 —— 数据库结构
--
-- 完全对照原「居流后台」PHP 版的功能与数据模型，只把运行时换成 Node。
--
-- 与原版的关键差异（有意为之）：
--   1. 原版给每个 appid 建一套动态表（{appid}user、{appid}sc …），
--      表数量随站点数无限增长，无法备份与迁移。
--      这里改为**统一表 + app_id 外键**，读写同一套表。
--   2. 原版字段用 text 存数字/布尔；这里用正确类型，便于统计与索引。
--   3. 原版无外键与唯一约束；这里补齐，靠数据库兜住重复注册等脏数据。
--
-- 表清单（对应原版）：
--   admin       站长账号（原 user 表中 role=站长 的部分）
--   api_apps    对接应用 / API 密钥（原 api 表）
--   app_users   终端用户（原 {appid}user）
--   app_coins   金币流水（原版直接把 jb 存在用户行，无流水）
--   shop_items  商品（原 {appid}sc）
--   shop_orders 订单（原版无）
--   redeem_codes 卡密（原版动态表）
--   pay_orders  支付订单（原 pay_order）
--   documents   文档（原 file_* 动态表）
--   feedbacks   反馈（原 feedback_* 动态表）
--   sources     源码/作品（原 iapp）
--   releases    版本更新（原 gxbb/gxlj/gxnr 三个 txt）
--   notices     公告（原 notice_*）
--   stats       启动/注册/签到打点（原 statistics_*）
--   vio_codes   邮箱验证码（原版无持久化，靠 session 临时存）
-- ===================================================================

SET NAMES utf8mb4;
SET time_zone = '+08:00';

-- -------------------------------------------------------------------
-- 1. 站长（后台账号）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin` (
  `id`            CHAR(36)      NOT NULL,
  `username`      VARCHAR(64)   NOT NULL COMMENT '登录账号',
  `password_hash` VARCHAR(120)  NOT NULL,
  -- 澜枢通行证 UID（U+8位）。为空代表还没绑定通行证，仍用本地账号密码登录
  `passport_uid`  VARCHAR(16)   NULL COMMENT '澜枢通行证 UID',
  `email`         VARCHAR(160)  NOT NULL DEFAULT '',
  `qq`            VARCHAR(32)   NOT NULL DEFAULT '',
  -- 原版 viptime：会员到期时间戳。站长需会员才能用商城等高级功能
  `vip_expires_at` DATETIME     NULL,
  `status`        VARCHAR(16)   NOT NULL DEFAULT 'active' COMMENT 'active/disabled',
  -- 1 = 该站长账号同时是本平台管理员：可进平台后台、管理站长社区
  `is_platform`   TINYINT(1)    NOT NULL DEFAULT 0 COMMENT '是否平台管理员',
  `created_at`    DATETIME      NOT NULL,
  `updated_at`    DATETIME      NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_username` (`username`),
  UNIQUE KEY `uq_admin_passport_uid` (`passport_uid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站长账号';

-- -------------------------------------------------------------------
-- 2. 对接应用 / API 密钥（原 api 表，每行就是一个 appid）
--
-- 原版的字段语义（逐个对应）：
--   user     站长账号        name   应用名       appid  应用标识
--   time     创建时间        key    密钥（原版用 strtotime(time) 当密钥，这里用独立 secret）
--   dl       登录开关        dlxx   登录关闭提示
--   zc       注册开关        zcxx   注册关闭提示   zcjb  注册赠送金币
--   zcvip    仅会员可注册    vip    仅会员可使用应用
--   qd       签到开关        qdxx   签到关闭提示   qdjb  签到赠送金币
--   jb       金币池          qb     钱包开关
--   sc       商城开关        scxx   商城关闭提示
--   email    发信邮箱        emailsq SMTP 授权码
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `api_apps` (
  `id`           CHAR(36)      NOT NULL,
  `admin_id`     CHAR(36)      NOT NULL COMMENT '归属站长',
  `appid`        VARCHAR(48)   NOT NULL COMMENT '对外应用标识',
  `secret`       VARCHAR(64)   NOT NULL COMMENT 'API 密匙（敏感操作校验）',
  `name`         VARCHAR(120)  NOT NULL DEFAULT '',
  `created_at`   DATETIME      NOT NULL,
  `updated_at`   DATETIME      NOT NULL,

  /* ---- 功能开关：true 开启 / false 关闭；关闭时返回对应提示文案 ---- */
  `login_enabled`    TINYINT(1) NOT NULL DEFAULT 1,
  `login_closed_msg` VARCHAR(255) NOT NULL DEFAULT '登录功能已关闭',
  `register_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `register_closed_msg` VARCHAR(255) NOT NULL DEFAULT '注册功能已关闭',
  `register_bonus`   INT        NOT NULL DEFAULT 0 COMMENT '注册赠送金币（原 zcjb）',
  `register_vip_only` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '仅会员可注册（原 zcvip）',
  `app_vip_only`     TINYINT(1) NOT NULL DEFAULT 0 COMMENT '仅会员可使用应用（原 vip）',
  `sign_enabled`     TINYINT(1) NOT NULL DEFAULT 1,
  `sign_closed_msg`  VARCHAR(255) NOT NULL DEFAULT '签到功能已关闭',
  `sign_bonus`       INT        NOT NULL DEFAULT 0 COMMENT '签到赠送金币（原 qdjb）',
  `wallet_enabled`   TINYINT(1) NOT NULL DEFAULT 1 COMMENT '钱包开关（原 qb）',
  `shop_enabled`     TINYINT(1) NOT NULL DEFAULT 1,
  `shop_closed_msg`  VARCHAR(255) NOT NULL DEFAULT '商城功能已关闭',

  /* ---- 邮件：站长自己的发信配置 ---- */
  `mail_from`     VARCHAR(160) NOT NULL DEFAULT '',
  `mail_secret`   VARCHAR(255) NOT NULL DEFAULT '',

  /* ---- 平台侧管控（最终管理员可改，站长不可见内部字段） ---- */
  `platform_status` VARCHAR(16) NOT NULL DEFAULT 'normal' COMMENT 'normal/frozen',
  `freeze_reason`   VARCHAR(255) NOT NULL DEFAULT '',

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_apps_appid` (`appid`),
  KEY `idx_apps_admin` (`admin_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='API 应用与密钥';

-- -------------------------------------------------------------------
-- 3. 终端用户（原 {appid}user）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `app_users` (
  `id`          CHAR(36)     NOT NULL,
  `app_id`      CHAR(36)     NOT NULL,
  `username`    VARCHAR(64)  NOT NULL,
  `password_hash` VARCHAR(120) NOT NULL,
  `nickname`    VARCHAR(64)  NOT NULL DEFAULT '',
  `email`       VARCHAR(160) NOT NULL DEFAULT '',
  `qq`          VARCHAR(32)  NOT NULL DEFAULT '',
  `autograph`   VARCHAR(200) NOT NULL DEFAULT '' COMMENT '签名',
  `coin`        INT          NOT NULL DEFAULT 0 COMMENT '金币（原 jb）',
  `vip_expires_at` DATETIME  NULL COMMENT '会员到期（原 viptime）',
  `banned_until`   DATETIME  NULL COMMENT '封禁到期（原 ban/bantime）',
  `status`      VARCHAR(16)  NOT NULL DEFAULT 'active',
  `created_at`  DATETIME     NOT NULL,
  `updated_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_app_username` (`app_id`, `username`),
  KEY `idx_users_app` (`app_id`),
  CONSTRAINT `fk_users_app` FOREIGN KEY (`app_id`) REFERENCES `api_apps` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='终端用户';

-- -------------------------------------------------------------------
-- 4. 金币流水（原版无，新增以便对账）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `app_coins` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `user_id`    CHAR(36)     NOT NULL,
  `delta`      INT          NOT NULL COMMENT '正为增、负为减',
  `balance`    INT          NOT NULL COMMENT '变动后余额',
  `type`       VARCHAR(32)  NOT NULL COMMENT 'register/sign/shop/redeem/admin/grant',
  `memo`       VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_coins_app_user` (`app_id`, `user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='金币流水';

-- -------------------------------------------------------------------
-- 5. 商品（原 {appid}sc）
--   原字段：name jg(价格) kc(库存) ys(已售) lx(类型 vip|text)
--           ts(提示/会员天数) dz(会员折扣) js(介绍) tp(图片)
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `shop_items` (
  `id`          CHAR(36)     NOT NULL,
  `app_id`      CHAR(36)     NOT NULL,
  `name`        VARCHAR(120) NOT NULL,
  `kind`        VARCHAR(16)  NOT NULL DEFAULT 'text' COMMENT 'vip=卖会员天数 / text=卖文本内容',
  `price`       INT          NOT NULL DEFAULT 0,
  `stock`       INT          NOT NULL DEFAULT 0 COMMENT '-1 表示不限量',
  `sold`        INT          NOT NULL DEFAULT 0,
  `vip_discount` DECIMAL(4,2) NOT NULL DEFAULT 1.00 COMMENT '会员折扣 0~1',
  `deliver_text` TEXT        NULL COMMENT 'kind=vip 时为天数；kind=text 时为交付内容',
  `intro`       TEXT         NULL,
  `image`       VARCHAR(512) NOT NULL DEFAULT '',
  `status`      VARCHAR(16)  NOT NULL DEFAULT 'on_sale',
  `created_at`  DATETIME     NOT NULL,
  `updated_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_shop_app` (`app_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品';

-- -------------------------------------------------------------------
-- 6. 商品订单（原版无记录，新增）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `shop_orders` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `user_id`    CHAR(36)     NOT NULL,
  `item_id`    CHAR(36)     NOT NULL,
  `item_name`  VARCHAR(120) NOT NULL,
  `item_kind`  VARCHAR(16)  NOT NULL,
  `list_price` INT          NOT NULL DEFAULT 0,
  `paid`       INT          NOT NULL DEFAULT 0,
  `discount`   DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  `delivered`  TEXT         NULL,
  `vip_days`   INT          NULL,
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_orders_app` (`app_id`, `created_at`),
  KEY `idx_orders_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品订单';

-- -------------------------------------------------------------------
-- 7. 卡密（原动态表）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `redeem_codes` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `code`       VARCHAR(40)  NOT NULL,
  `batch_no`   VARCHAR(32)  NOT NULL DEFAULT '',
  `kind`       VARCHAR(16)  NOT NULL DEFAULT 'coin' COMMENT 'coin=金币 / vip=会员天数',
  `amount`     INT          NOT NULL DEFAULT 0,
  `scope`      VARCHAR(16)  NOT NULL DEFAULT 'app' COMMENT 'app=应用卡密（给终端用户）/ platform=平台卡密（给站长兑换会员）',
  `status`     VARCHAR(16)  NOT NULL DEFAULT 'unused' COMMENT 'unused/used/revoked',
  `used_by`    CHAR(36)     NULL,
  `used_at`    DATETIME     NULL,
  `expires_at` DATETIME     NULL,
  `note`       VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_codes_app_code` (`app_id`, `code`),
  KEY `idx_codes_status` (`app_id`, `status`),
  KEY `idx_codes_batch` (`batch_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='卡密';

-- -------------------------------------------------------------------
-- 8. 支付订单（原 pay_order）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pay_orders` (
  `id`         CHAR(36)     NOT NULL,
  `admin_id`   CHAR(36)     NOT NULL COMMENT '充值给站长（买会员/金币包）',
  `money_fen`  INT          NOT NULL DEFAULT 0 COMMENT '金额（分）',
  `trade_no`   VARCHAR(48)  NOT NULL,
  `kind`       VARCHAR(16)  NOT NULL DEFAULT 'vip' COMMENT 'vip/coin',
  `amount`     INT          NOT NULL DEFAULT 0 COMMENT '到账数量',
  `status`     VARCHAR(16)  NOT NULL DEFAULT 'pending' COMMENT 'pending/paid/failed',
  `paid_at`    DATETIME     NULL,
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pay_trade` (`trade_no`),
  KEY `idx_pay_admin` (`admin_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='支付订单';

-- -------------------------------------------------------------------
-- 9. 文档（原 file_* 动态表）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `documents` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `title`      VARCHAR(200) NOT NULL,
  `content`    LONGTEXT     NULL,
  `created_at` DATETIME     NOT NULL,
  `updated_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_docs_app` (`app_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文档';

-- -------------------------------------------------------------------
-- 10. 反馈（原 feedback_* 动态表）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `feedbacks` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `user_id`    CHAR(36)     NULL,
  `user_name`  VARCHAR(64)  NOT NULL DEFAULT '',
  `content`    TEXT         NOT NULL,
  `reply`      TEXT         NULL,
  `status`     VARCHAR(16)  NOT NULL DEFAULT 'pending' COMMENT 'pending/replied',
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_fb_app` (`app_id`, `status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户反馈';

-- -------------------------------------------------------------------
-- 11. 源码 / 作品（原 iapp 表）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sources` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NULL COMMENT '可为空：站长自己的示例资源',
  `admin_id`   CHAR(36)     NOT NULL,
  `title`      VARCHAR(160) NOT NULL,
  `image`      VARCHAR(512) NOT NULL DEFAULT '',
  `link`       VARCHAR(512) NOT NULL DEFAULT '',
  `version_tag` VARCHAR(32) NOT NULL DEFAULT '' COMMENT 'V3 / V5',
  `content`    TEXT         NULL,
  `status`     VARCHAR(16)  NOT NULL DEFAULT 'pending' COMMENT 'pending/approved/rejected',
  `review_note` VARCHAR(500) NOT NULL DEFAULT '',
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_src_admin` (`admin_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='源码与作品';

-- -------------------------------------------------------------------
-- 12. 版本更新（原 gxbb/gxlj/gxnr 三个 txt）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `releases` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `edition`    VARCHAR(32)  NOT NULL COMMENT '版本号（原 edition）',
  `link`       VARCHAR(512) NOT NULL COMMENT '下载链接',
  `content`    TEXT         NULL COMMENT '更新说明',
  `is_latest`  TINYINT(1)   NOT NULL DEFAULT 1,
  `force`      TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 = 强制更新',
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_rel_app` (`app_id`, `is_latest`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='版本更新';

-- -------------------------------------------------------------------
-- 13. 公告（原 notice_*）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `notices` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `content`    TEXT         NOT NULL,
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_notice_app` (`app_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='公告';

-- -------------------------------------------------------------------
-- 14. 统计打点（原 statistics_*）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `stats` (
  `id`          CHAR(36)    NOT NULL,
  `app_id`      CHAR(36)    NOT NULL,
  `kind`        VARCHAR(16) NOT NULL COMMENT 'launch/register/sign',
  `user_id`     CHAR(36)    NULL,
  `occurred_on` DATE        NOT NULL,
  `created_at`  DATETIME    NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_stats_app_day` (`app_id`, `kind`, `occurred_on`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='启动与注册统计';

-- -------------------------------------------------------------------
-- 15. 邮箱验证码（原版无持久化，新增）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `verify_codes` (
  `id`         CHAR(36)     NOT NULL,
  `app_id`     CHAR(36)     NOT NULL,
  `email`      VARCHAR(160) NOT NULL,
  `purpose`    VARCHAR(24)  NOT NULL COMMENT 'register/change_email/reset',
  `code`       VARCHAR(12)  NOT NULL,
  `expires_at` DATETIME     NOT NULL,
  `used_at`    DATETIME     NULL,
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_code_lookup` (`app_id`, `email`, `purpose`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='邮箱验证码';

-- -------------------------------------------------------------------
-- 16. 社区板块（站长建版，如「综合讨论」「公告区」）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `forum_boards` (
  `id`          CHAR(36)     NOT NULL,
  `app_id`      CHAR(36)     NOT NULL,
  `name`        VARCHAR(64)  NOT NULL,
  `intro`       VARCHAR(255) NOT NULL DEFAULT '',
  `icon`        VARCHAR(16)  NOT NULL DEFAULT '' COMMENT 'emoji 或短字符',
  `sort`        INT          NOT NULL DEFAULT 100 COMMENT '越小越靠前',
  `post_min_role` VARCHAR(16) NOT NULL DEFAULT 'all' COMMENT 'all/vip/admin：发帖最低身份',
  `status`      VARCHAR(16)  NOT NULL DEFAULT 'open' COMMENT 'open/locked',
  `created_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_board_app` (`app_id`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='社区板块';

-- -------------------------------------------------------------------
-- 17. 社区帖子
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `forum_posts` (
  `id`          CHAR(36)     NOT NULL,
  `app_id`      CHAR(36)     NOT NULL,
  `board_id`    CHAR(36)     NOT NULL,
  `user_id`     CHAR(36)     NULL COMMENT '终端用户；站长发帖为空',
  `author_name` VARCHAR(64)  NOT NULL DEFAULT '',
  `author_role` VARCHAR(16)  NOT NULL DEFAULT 'user' COMMENT 'user/admin',
  `title`       VARCHAR(160) NOT NULL,
  `content`     TEXT         NOT NULL,
  `pinned`      TINYINT(1)   NOT NULL DEFAULT 0,
  `locked`      TINYINT(1)   NOT NULL DEFAULT 0,
  `status`      VARCHAR(16)  NOT NULL DEFAULT 'normal' COMMENT 'normal/hidden/deleted',
  `views`       INT          NOT NULL DEFAULT 0,
  `likes`       INT          NOT NULL DEFAULT 0,
  `replies`     INT          NOT NULL DEFAULT 0,
  `last_reply_at` DATETIME   NULL,
  `created_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_post_board` (`app_id`, `board_id`, `status`, `created_at`),
  KEY `idx_post_user` (`app_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='社区帖子';

-- -------------------------------------------------------------------
-- 18. 社区回复（支持二级：parent_id 指向被回复的那条）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `forum_replies` (
  `id`          CHAR(36)     NOT NULL,
  `app_id`      CHAR(36)     NOT NULL,
  `post_id`     CHAR(36)     NOT NULL,
  `parent_id`   CHAR(36)     NULL COMMENT '二级回复指向父回复',
  `user_id`     CHAR(36)     NULL,
  `author_name` VARCHAR(64)  NOT NULL DEFAULT '',
  `author_role` VARCHAR(16)  NOT NULL DEFAULT 'user',
  `content`     TEXT         NOT NULL,
  `status`      VARCHAR(16)  NOT NULL DEFAULT 'normal' COMMENT 'normal/hidden/deleted',
  `created_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reply_post` (`post_id`, `status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='社区回复';

-- -------------------------------------------------------------------
-- 19. 社区点赞（同一人对同一目标的去重）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `forum_likes` (
  `id`          CHAR(36)     NOT NULL,
  `app_id`      CHAR(36)     NOT NULL,
  `target_type` VARCHAR(16)  NOT NULL COMMENT 'post/reply',
  `target_id`   CHAR(36)     NOT NULL,
  `user_key`    VARCHAR(80)  NOT NULL COMMENT '终端用户ID或站长:xxx',
  `created_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_like` (`target_type`, `target_id`, `user_key`),
  KEY `idx_like_app` (`app_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='社区点赞';

-- ===================================================================
-- 平台级（最终管理员）—— 与站长层完全分离
--
-- 站长（admin）只看到自己的应用；
-- 平台管理员（platform_admin）看到所有站长、所有应用、所有终端用户。
-- ===================================================================

-- -------------------------------------------------------------------
-- 20. 平台管理员（最终管理员）
--
-- 与 admin 表分开存：站长无法通过任何站长接口读到这一层，
-- 令牌里带 scope='platform'，站长令牌 scope='boss'，互不通用。
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `platform_admins` (
  `id`            CHAR(36)      NOT NULL,
  `username`      VARCHAR(64)   NOT NULL COMMENT '登录账号',
  `password_hash` VARCHAR(120)  NOT NULL,
  `nickname`      VARCHAR(64)   NOT NULL DEFAULT '',
  `email`         VARCHAR(160)  NOT NULL DEFAULT '',
  `role`          VARCHAR(16)   NOT NULL DEFAULT 'owner' COMMENT 'owner/support',
  `status`        VARCHAR(16)   NOT NULL DEFAULT 'active' COMMENT 'active/disabled',
  `last_login_at` DATETIME      NULL,
  `last_login_ip` VARCHAR(64)   NOT NULL DEFAULT '',
  `created_at`    DATETIME      NOT NULL,
  `updated_at`    DATETIME      NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_platform_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='平台管理员';

-- -------------------------------------------------------------------
-- 21. 平台动态日志（最终管理员的操作留痕）
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `platform_logs` (
  `id`          CHAR(36)      NOT NULL,
  `actor_id`    CHAR(36)      NOT NULL DEFAULT '',
  `actor_name`  VARCHAR(64)   NOT NULL DEFAULT '',
  `action`      VARCHAR(64)   NOT NULL COMMENT '如 boss.freeze / app.delete / platform.login',
  `target_type` VARCHAR(32)   NOT NULL DEFAULT '',
  `target_id`   VARCHAR(64)   NOT NULL DEFAULT '',
  `target_name` VARCHAR(160)  NOT NULL DEFAULT '',
  `detail`      VARCHAR(500)  NOT NULL DEFAULT '',
  `ip`          VARCHAR(64)   NOT NULL DEFAULT '',
  `created_at`  DATETIME      NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_plog_time` (`created_at`),
  KEY `idx_plog_actor` (`actor_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='平台操作日志';

-- -------------------------------------------------------------------
-- 22-25. 站长社区（跨应用、只有站长能进）
--
-- 与 forum_* 的区别：没有 app_id。所有站长共用同一片广场，
-- 方便「同行之间交流」；平台管理员可以以「平台」身份发言。
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `boss_boards` (
  `id`         CHAR(36)     NOT NULL,
  `name`       VARCHAR(64)  NOT NULL,
  `intro`      VARCHAR(255) NOT NULL DEFAULT '',
  `icon`       VARCHAR(16)  NOT NULL DEFAULT '',
  `sort`       INT          NOT NULL DEFAULT 100,
  `status`     VARCHAR(16)  NOT NULL DEFAULT 'open' COMMENT 'open/locked',
  `created_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_bboard_sort` (`sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站长社区板块';

CREATE TABLE IF NOT EXISTS `boss_posts` (
  `id`          CHAR(36)     NOT NULL,
  `board_id`    CHAR(36)     NOT NULL,
  `author_id`   CHAR(36)     NOT NULL DEFAULT '',
  `author_name` VARCHAR(64)  NOT NULL DEFAULT '',
  `author_role` VARCHAR(16)  NOT NULL DEFAULT 'boss' COMMENT 'boss/platform',
  `title`       VARCHAR(160) NOT NULL,
  `content`     TEXT         NOT NULL,
  `pinned`      TINYINT(1)   NOT NULL DEFAULT 0,
  `spotlight`   TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '平台推荐/精华',
  `locked`      TINYINT(1)   NOT NULL DEFAULT 0,
  `status`      VARCHAR(16)  NOT NULL DEFAULT 'normal' COMMENT 'normal/hidden/deleted',
  `views`       INT          NOT NULL DEFAULT 0,
  `likes`       INT          NOT NULL DEFAULT 0,
  `replies`     INT          NOT NULL DEFAULT 0,
  `last_reply_at` DATETIME   NULL,
  `created_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_bpost_board` (`board_id`, `status`, `created_at`),
  KEY `idx_bpost_author` (`author_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站长社区帖子';

CREATE TABLE IF NOT EXISTS `boss_replies` (
  `id`          CHAR(36)     NOT NULL,
  `post_id`     CHAR(36)     NOT NULL,
  `parent_id`   CHAR(36)     NULL,
  `author_id`   CHAR(36)     NOT NULL DEFAULT '',
  `author_name` VARCHAR(64)  NOT NULL DEFAULT '',
  `author_role` VARCHAR(16)  NOT NULL DEFAULT 'boss' COMMENT 'boss/platform',
  `content`     TEXT         NOT NULL,
  `status`      VARCHAR(16)  NOT NULL DEFAULT 'normal',
  `created_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_breply_post` (`post_id`, `status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站长社区回复';

CREATE TABLE IF NOT EXISTS `boss_likes` (
  `id`          CHAR(36)     NOT NULL,
  `target_type` VARCHAR(16)  NOT NULL COMMENT 'post/reply',
  `target_id`   CHAR(36)     NOT NULL,
  `user_key`    VARCHAR(80)  NOT NULL,
  `created_at`  DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_blike` (`target_type`, `target_id`, `user_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站长社区点赞';
