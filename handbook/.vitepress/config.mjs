import { defineConfig } from 'vitepress'
import { tokenize } from './tokenize.mjs'

const guide = [
  { text: '开始使用', items: [
    { text: '首次调用', link: '/guide/first-call' },
    { text: '在线试用', link: '/guide/playground' },
    { text: '连接客户端', link: '/guide/clients' },
    { text: '钱包与用量', link: '/guide/usage' },
    { text: '共享池', link: '/guide/merchant' },
  ] },
  { text: '安装与维护', items: [
    { text: '选择发行包', link: '/install/download' },
    { text: '桌面启动', link: '/install/desktop' },
    { text: 'Linux 部署', link: '/install/linux' },
    { text: 'Docker 部署', link: '/install/docker' },
    { text: '管理员与域名', link: '/install/site' },
    { text: '备份与升级', link: '/install/upgrade' },
  ] },
  { text: '管理站点', items: [
    { text: '接入渠道', link: '/admin/channel' },
    { text: '价格与分组', link: '/admin/pricing' },
    { text: '账号与站点', link: '/admin/accounts' },
    { text: '故障排查', link: '/admin/troubleshooting' },
  ] },
  { text: '开发参考', items: [
    { text: '接口目录', link: '/reference/' },
    { text: '系统令牌', link: '/reference/tokens' },
    { text: '安装插件', link: '/plugins/install' },
    { text: '开发插件', link: '/plugins/develop' },
  ] },
]

const guideEn = [
  { text: 'Get started', items: [
    { text: 'First call', link: '/en/guide/first-call' },
    { text: 'Try in browser', link: '/en/guide/playground' },
    { text: 'Connect clients', link: '/en/guide/clients' },
    { text: 'Wallet and usage', link: '/en/guide/usage' },
    { text: 'Shared pools', link: '/en/guide/merchant' },
  ] },
  { text: 'Install and maintain', items: [
    { text: 'Choose a release', link: '/en/install/download' },
    { text: 'Desktop', link: '/en/install/desktop' },
    { text: 'Linux', link: '/en/install/linux' },
    { text: 'Docker', link: '/en/install/docker' },
    { text: 'Admin and domain', link: '/en/install/site' },
    { text: 'Backup and upgrade', link: '/en/install/upgrade' },
  ] },
  { text: 'Manage the site', items: [
    { text: 'Channels', link: '/en/admin/channel' },
    { text: 'Pricing and groups', link: '/en/admin/pricing' },
    { text: 'Accounts and site', link: '/en/admin/accounts' },
    { text: 'Troubleshooting', link: '/en/admin/troubleshooting' },
  ] },
  { text: 'Developer reference', items: [
    { text: 'API reference', link: '/en/reference/' },
    { text: 'System tokens', link: '/en/reference/tokens' },
    { text: 'Install plugins', link: '/en/plugins/install' },
    { text: 'Develop plugins', link: '/en/plugins/develop' },
  ] },
]

export default defineConfig({
  lang: 'zh-CN', title: 'AnyFlows 文档', description: '安装 AnyFlows、接入模型、查询费用和开发插件的中文手册。',
  base: process.env.DOCS_BASE || '/',
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: (process.env.DOCS_BASE || '/') + 'mark.svg' }],
    ['meta', { name: 'theme-color', content: '#3b5cf0' }],
  ],
  locales: {
    root: { label: '简体中文', lang: 'zh-CN', link: '/' },
    en: {
      label: 'English', lang: 'en-US', link: '/en/',
      title: 'AnyFlows Docs',
      description: 'The handbook for installing AnyFlows, adding channels, setting prices, calling models and building plugins.',
      themeConfig: {
        siteTitle: 'AnyFlows Docs', logo: '/mark.svg',
        nav: [{ text: 'Handbook', link: '/en/guide/first-call' }, { text: 'API reference', link: '/en/reference/' },
          { text: 'Download', link: 'https://github.com/ChuqiCloud/AnyFlows/releases' },
          { text: 'AcmeCloud', link: 'https://www.acmecloud.cn/' }],
        sidebar: guideEn,
        outline: { label: 'On this page', level: [2, 3] },
        docFooter: { prev: 'Previous', next: 'Next' }, sidebarMenuLabel: 'Documentation', returnToTopLabel: 'Back to top',
        darkModeSwitchLabel: 'Appearance', darkModeSwitchTitle: 'Switch to dark', lightModeSwitchTitle: 'Switch to light',
        skipToContentLabel: 'Skip to content', externalLinkIcon: true,
      },
    },
  },
  themeConfig: {
    siteTitle: 'AnyFlows 文档', logo: '/mark.svg',
    nav: [{ text: '使用手册', link: '/guide/first-call' }, { text: '接口目录', link: '/reference/' },
      { text: '下载', link: 'https://github.com/ChuqiCloud/AnyFlows/releases' },
      { text: '云上极致', link: 'https://www.acmecloud.cn/' }],
    socialLinks: [{ icon: 'github', link: 'https://github.com/ChuqiCloud/AnyFlows' }],
    sidebar: guide,
    search: { provider: 'local', options: { miniSearch: { options: { tokenize } }, locales: { root: { translations: {
      button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
      modal: { noResultsText: '没有找到相关内容', resetButtonTitle: '清空搜索', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } },
    } }, en: { translations: {
      button: { buttonText: 'Search docs', buttonAriaLabel: 'Search docs' },
      modal: { noResultsText: 'No results found', resetButtonTitle: 'Clear search', footer: { selectText: 'to select', navigateText: 'to navigate', closeText: 'to close' } },
    } } } } },
    outline: { label: '本页内容', level: [2, 3] },
    docFooter: { prev: '上一篇', next: '下一篇' }, sidebarMenuLabel: '文档目录', returnToTopLabel: '回到顶部',
    darkModeSwitchLabel: '外观', darkModeSwitchTitle: '切换到深色', lightModeSwitchTitle: '切换到浅色',
    skipToContentLabel: '跳到正文', externalLinkIcon: true,
  },
})
