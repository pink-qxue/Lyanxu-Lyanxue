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
  `email`         VARCHAR(160)  NOT NULL DEFAULT '',
  `qq`            VARCHAR(32)   NOT NULL DEFAULT '',
  -- 原版 viptime：会员到期时间戳。站长需会员才能用商城等高级功能
  `vip_expires_at` DATETIME     NULL,
  `status`        VARCHAR(16)   NOT NULL DEFAULT 'active' COMMENT 'active/disabled',
  `created_at`    DATETIME      NOT NULL,
  `updated_at`    DATETIME      NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_username` (`username`)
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
