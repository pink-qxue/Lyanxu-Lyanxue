import auth from './auth.js'
import manage from './manage.js'
import logs from './logs.js'
import square from './square.js'
import redeem from './redeem.js'

/**
 * §6.3 平台后台（最终管理员）API —— 前缀 /platform/api
 *
 * 这是压在站长层之上的第三层：
 *   平台管理员 → 管理所有站长 → 站长管理自己的应用 → 终端用户
 */
export default async function registerPlatformRoutes(app) {
  auth(app)
  manage(app)
  logs(app)
  square(app)
  redeem(app)
  app.log.info('平台后台接口已注册')
}
