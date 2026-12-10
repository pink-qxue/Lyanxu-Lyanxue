import system from './system.js'
import user from './user.js'
import redeem from './redeem.js'
import shop from './shop.js'
import doc from './doc.js'
import feedback from './feedback.js'
import forum from './forum.js'

/**
 * §5 用户侧 39 个接口
 */
export default async function registerApiRoutes(app) {
  system(app)
  user(app)
  redeem(app)
  shop(app)
  doc(app)
  feedback(app)
  forum(app)

  app.log.info('用户侧接口已注册（48 个）')
}
