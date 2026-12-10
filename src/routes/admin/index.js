import auth from './auth.js'
import apps from './apps.js'
import users from './users.js'
import shop from './shop.js'
import redeem from './redeem.js'
import docs from './docs.js'
import content from './content.js'
import pay from './pay.js'
import forum from './forum.js'

/**
 * §6.2 管理侧 API（前缀 /admin/api）
 */
export default async function registerAdminRoutes(app) {
  auth(app)
  apps(app)
  users(app)
  shop(app)
  redeem(app)
  docs(app)
  content(app)
  pay(app)
  forum(app)
  app.log.info('管理侧接口已注册')
}
