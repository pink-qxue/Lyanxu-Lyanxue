import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(__dirname, '..')

const bool = (v, def = false) =>
  v === undefined || v === '' ? def : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase())

export const config = {
  root: ROOT,
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',

  db: {
    client: (process.env.DB_CLIENT || 'sqlite').toLowerCase(),
    sqliteFile: path.resolve(ROOT, process.env.SQLITE_FILE || './data/relay.db'),
    mysql: {
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'lyanxu',
    },
  },

  token: {
    secret: process.env.TOKEN_SECRET || 'dev-insecure-secret-please-change',
    ttlHours: Number(process.env.TOKEN_TTL_HOURS || 72),
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 465),
    secure: bool(process.env.SMTP_SECURE, true),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || '',
  },

  epay: {
    enable: bool(process.env.EPAY_ENABLE, false),
    gateway: process.env.EPAY_GATEWAY || '',
    pid: process.env.EPAY_PID || '',
    key: process.env.EPAY_KEY || '',
    notifyUrl: process.env.EPAY_NOTIFY_URL || '',
    returnUrl: process.env.EPAY_RETURN_URL || '',
  },

  // 会员单价（元/天），站长充值用；原版按套餐在后台配
  vipPricePerDay: Number(process.env.VIP_PRICE_PER_DAY || 0.5),
}

export default config
