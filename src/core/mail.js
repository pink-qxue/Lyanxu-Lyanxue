import nodemailer from 'nodemailer'
import config from '../config.js'

/**
 * 邮件（§5.1 email_send / 验证码 / 找回密码）
 *
 * 两种配置来源：
 *   1. 应用级：api_apps.mail_from + api_apps.mail_secret（原版就是站长自己填）
 *   2. 全局：.env 里的 SMTP_*
 *
 * 都没配 → 开发模式：验证码打到控制台，接口仍返回成功，
 * 保证注册/改邮箱等流程可联调（生产必须配 SMTP）。
 */

const HOSTS = [
  ['qq.com', 'smtp.qq.com'],
  ['foxmail.com', 'smtp.qq.com'],
  ['163.com', 'smtp.163.com'],
  ['126.com', 'smtp.126.com'],
  ['yeah.net', 'smtp.yeah.net'],
  ['sina.com', 'smtp.sina.com'],
  ['aliyun.com', 'smtp.aliyun.com'],
  ['gmail.com', 'smtp.gmail.com'],
  ['outlook.com', 'smtp.office365.com'],
  ['hotmail.com', 'smtp.office365.com'],
]

export function guessHost(email) {
  const domain = String(email || '').split('@')[1]?.toLowerCase() || ''
  const hit = HOSTS.find(([d]) => domain === d || domain.endsWith(`.${d}`))
  return hit ? hit[1] : domain ? `smtp.${domain}` : ''
}

export function smtpOf(app) {
  if (app?.mail_from && app?.mail_secret) {
    return {
      host: guessHost(app.mail_from),
      port: 465,
      secure: true,
      auth: { user: app.mail_from, pass: app.mail_secret },
      from: app.mail_from,
      source: 'app',
    }
  }
  if (config.smtp.host && config.smtp.user) {
    return {
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: { user: config.smtp.user, pass: config.smtp.pass },
      from: config.smtp.from || config.smtp.user,
      source: 'global',
    }
  }
  return null
}

/** 是否已配置 SMTP */
export const mailReady = (app) => !!smtpOf(app)

/**
 * 发信
 * @returns {{sent:boolean, dev:boolean, error?:string}}
 */
export async function sendMail(app, { to, subject, html, text }) {
  const smtp = smtpOf(app)
  if (!smtp) {
    console.log(`\n[MAIL:DEV] → ${to}\n  主题: ${subject}\n  内容: ${text || String(html).replace(/<[^>]+>/g, ' ')}\n`)
    return { sent: false, dev: true }
  }
  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: smtp.auth,
    })
    await transporter.sendMail({
      from: `"${app?.name || '澜枢 · 涟雪云'}" <${smtp.from}>`,
      to,
      subject,
      html,
      text,
    })
    return { sent: true, dev: false }
  } catch (err) {
    console.error('[MAIL:ERROR]', err.message)
    return { sent: false, dev: false, error: err.message }
  }
}

export function codeMail({ appName, code, minutes = 10, purpose = '验证' }) {
  return {
    subject: `【${appName || '澜枢 · 涟雪云'}】${purpose}验证码：${code}`,
    text: `您的${purpose}验证码是 ${code}，${minutes} 分钟内有效。如非本人操作请忽略。`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:520px">
      <h3 style="margin:0 0 12px">${appName || '澜枢 · 涟雪云'}</h3>
      <p style="color:#475569">您的${purpose}验证码：</p>
      <p style="font-size:32px;letter-spacing:6px;font-weight:700;margin:8px 0 16px">${code}</p>
      <p style="color:#94a3b8;font-size:13px">${minutes} 分钟内有效，如非本人操作请忽略。</p>
    </div>`,
  }
}
