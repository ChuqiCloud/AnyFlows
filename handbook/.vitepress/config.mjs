import { defineConfig } from 'vitepress'
import { tokenize } from './tokenize.mjs'

const guide = [
  { text: '开始使用', items: [
    { text: '第一次调用模型', link: '/guide/first-call' },
    { text: '在网页里试模型', link: '/guide/playground' },
    { text: '连接客户端', link: '/guide/clients' },
    { text: '钱包、额度与调用日志', link: '/guide/usage' },
    { text: '从共享池选择服务', link: '/guide/merchant' },
  ] },
  { text: '安装与维护', items: [
    { text: '选择发行包', link: '/install/download' },
    { text: '在自己的电脑上启动', link: '/install/desktop' },
    { text: '在 Linux 服务器上安装', link: '/install/linux' },
    { text: '创建管理员与绑定域名', link: '/install/site' },
    { text: '备份、更新与恢复', link: '/install/upgrade' },
  ] },
  { text: '管理站点', items: [
    { text: '接入第一个渠道', link: '/admin/channel' },
    { text: '设置模型价格和分组', link: '/admin/pricing' },
    { text: '账号、邮件与站点设置', link: '/admin/accounts' },
    { text: '排查调用和运行故障', link: '/admin/troubleshooting' },
  ] },
  { text: '开发参考', items: [
    { text: '接口目录', link: '/reference/' },
    { text: '使用系统 API Token', link: '/reference/tokens' },
    { text: '安装与配置插件', link: '/plugins/install' },
    { text: '编写第一个插件', link: '/plugins/develop' },
  ] },
]
export default defineConfig({
  lang: 'zh-CN', title: 'AnyFlows 文档', description: '安装 AnyFlows、接入模型、查询费用和开发插件的中文手册。',
  base: process.env.DOCS_BASE || '/',
  head: [['meta', { name: 'theme-color', content: '#127467' }]],
  themeConfig: {
    siteTitle: 'AnyFlows 文档', logo: '/mark.svg',
    nav: [{ text: '使用手册', link: '/guide/first-call' }, { text: '接口目录', link: '/reference/' },
      { text: '下载', link: 'https://github.com/ChuqiCloud/AnyFlows/releases' },
      { text: '进入站点', link: 'https://www.anyflows.cn' }],
    socialLinks: [{ icon: 'github', link: 'https://github.com/ChuqiCloud/AnyFlows' }],
    sidebar: guide,
    search: { provider: 'local', options: { miniSearch: { options: { tokenize } }, locales: { root: { translations: {
      button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
      modal: { noResultsText: '没有找到相关内容', resetButtonTitle: '清空搜索', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } },
    } } } } },
    outline: { label: '本页内容', level: [2, 3] },
    docFooter: { prev: '上一篇', next: '下一篇' }, sidebarMenuLabel: '文档目录', returnToTopLabel: '回到顶部',
    darkModeSwitchLabel: '外观', darkModeSwitchTitle: '切换到深色', lightModeSwitchTitle: '切换到浅色',
    skipToContentLabel: '跳到正文', externalLinkIcon: true,
  },
})
