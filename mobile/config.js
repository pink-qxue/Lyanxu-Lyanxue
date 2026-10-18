/**
 * 应用配置 —— 部署时只改这里
 *
 * baseUrl  站点地址（不带末尾斜杠），必须是完整地址，不能是相对路径
 * appid    默认应用 ID。留空则登录后自动选中账号下第一个应用，
 *          之后可在「我的 → 当前应用」里随时切换。
 *
 * 说明：本端是「站长管理台」，登录用的是站长账号（admin 表），
 *      不是终端用户账号，所以这里不再写死 backstage 密码。
 */
export const APP = {
  baseUrl: 'http://cloud.lyanxu.cn:106',
  appid: '',
}
