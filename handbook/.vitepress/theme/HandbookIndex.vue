<script setup>
import { withBase } from 'vitepress'
import { ArrowRight, BookOpen, Cable, Coins, KeyRound, PackageOpen, Puzzle, Server, Stethoscope, Users } from 'lucide-vue-next'
import ParticleStage from './ParticleStage.vue'

// 截图以下的第一屏：按真实操作顺序排的四步，而不是功能罗列
const steps = [
  { no: '01', name: '安装', note: '下载发行包，在本机或服务器上部署', icon: PackageOpen, link: '/install/download' },
  { no: '02', name: '接入渠道', note: '填写上游凭据，配置可用模型', icon: Cable, link: '/admin/channel' },
  { no: '03', name: '定价与分组', note: '设置模型价格与分组，签发模型 Key', icon: Coins, link: '/admin/pricing' },
  { no: '04', name: '发出请求', note: '使用模型 Key 调用接口，验证返回结果', icon: KeyRound, link: '/guide/first-call' },
]

// 与侧边栏同构：首页就是整份手册的地图
const sections = [
  { name: '开始使用', icon: BookOpen, note: '模型 Key、首次调用、客户端接入与用量查询。', links: [
    ['第一次调用模型', '/guide/first-call'],
    ['在网页里试模型', '/guide/playground'],
    ['连接客户端', '/guide/clients'],
    ['钱包、额度与调用日志', '/guide/usage'],
    ['从共享池选择服务', '/guide/merchant'],
  ] },
  { name: '安装与维护', icon: Server, note: '发行包选择、桌面、Linux 与 Docker 部署、升级与备份。', links: [
    ['选择发行包', '/install/download'],
    ['在自己的电脑上启动', '/install/desktop'],
    ['在 Linux 服务器上安装', '/install/linux'],
    ['使用 Docker 部署', '/install/docker'],
    ['创建管理员与绑定域名', '/install/site'],
    ['备份、更新与恢复', '/install/upgrade'],
  ] },
  { name: '管理站点', icon: Users, note: '渠道、模型定价、账号与站点设置。', links: [
    ['接入第一个渠道', '/admin/channel'],
    ['设置模型价格和分组', '/admin/pricing'],
    ['账号、邮件与站点设置', '/admin/accounts'],
    ['排查调用和运行故障', '/admin/troubleshooting'],
  ] },
  { name: '开发参考', icon: Puzzle, note: '接口目录、系统令牌与插件开发。', links: [
    ['接口目录', '/reference/'],
    ['使用系统 API Token', '/reference/tokens'],
    ['安装与配置插件', '/plugins/install'],
    ['编写第一个插件', '/plugins/develop'],
  ] },
]

const footerColumns = [
  { name: '手册', links: [
    { title: '第一次调用模型', path: '/guide/first-call' },
    { title: '选择发行包', path: '/install/download' },
    { title: 'Docker 部署', path: '/install/docker' },
    { title: '接入第一个渠道', path: '/admin/channel' },
    { title: '接口目录', path: '/reference/' },
  ] },
  { name: '项目', links: [
    { title: 'GitHub 仓库', path: 'https://github.com/ChuqiCloud/AnyFlows' },
    { title: '版本下载', path: 'https://github.com/ChuqiCloud/AnyFlows/releases' },
    { title: '问题反馈', path: 'https://github.com/ChuqiCloud/AnyFlows/issues' },
  ] },
]

const href = (path) => (path.startsWith('http') ? path : withBase(path.endsWith('/') ? path : path + '.html'))
const external = (path) => path.startsWith('http')
const linkTarget = '_blank'
const linkRel = 'noopener noreferrer'
</script>

<template>
  <ParticleStage />
  <main class="manual">
    <section class="hero">
      <h1><span>AnyFlows</span> 使用手册</h1>
      <p class="hero-lead">安装 AnyFlows、接入渠道、设置价格、调用模型和开发插件的中文手册。</p>
      <div class="entry-links">
        <a class="primary" :href="withBase('/install/download.html')"><PackageOpen :size="18" /> 安装 AnyFlows <ArrowRight :size="16" /></a>
        <a class="start" :href="withBase('/guide/first-call.html')"><BookOpen :size="18" /> 查看说明</a>
      </div>
    </section>

    <figure class="showcase">
      <img
        class="showcase-shot"
        :src="withBase('/showcase-models.jpg')"
        alt="AnyFlows 模型广场界面：按供应商筛选模型，查看输入、输出与缓存价格"
        width="2880"
        height="1880"
        fetchpriority="high"
      />
    </figure>

    <section class="pathway" aria-labelledby="pathway">
      <header class="section-head">
        <h2 id="pathway">部署流程</h2>
        <p>按顺序完成以下四步，站点即可对外提供 API。</p>
      </header>
      <ol>
        <li v-for="step in steps" :key="step.no">
          <a :href="href(step.link)">
            <span class="step-no">{{ step.no }}</span>
            <component :is="step.icon" :size="20" aria-hidden="true" />
            <strong>{{ step.name }}</strong>
            <small>{{ step.note }}</small>
          </a>
        </li>
      </ol>
    </section>

    <section class="manual-directory" aria-labelledby="directory">
      <header class="section-head">
        <h2 id="directory">按主题阅读</h2>
        <p>手册按以下四部分组织。</p>
      </header>
      <div class="subjects">
        <section v-for="section in sections" :key="section.name">
          <h3><component :is="section.icon" :size="18" />{{ section.name }}</h3>
          <p class="subject-note">{{ section.note }}</p>
          <ul><li v-for="[title, path] in section.links" :key="path"><a :href="href(path)">{{ title }}<ArrowRight :size="14" aria-hidden="true" /></a></li></ul>
        </section>
      </div>
    </section>

    <a class="diagnose" :href="withBase('/admin/troubleshooting.html')"><Stethoscope :size="20" /> 调用失败或服务异常<span>查看故障排查</span><ArrowRight :size="16" /></a>

    <footer class="manual-footer">
      <div class="footer-brand">
        <img :src="withBase('/mark.svg')" alt="AnyFlows" width="28" height="28" />
        <strong>AnyFlows</strong>
        <p>AnyFlows 是 AI 模型聚合管理与分发系统，将多家厂商的模型统一到同一套接口，部署在你自己的服务器上。</p>
      </div>
      <nav v-for="column in footerColumns" :key="column.name" :aria-label="column.name">
        <h3>{{ column.name }}</h3>
        <ul>
          <li v-for="item in column.links" :key="item.path">
            <a :href="href(item.path)" :target="external(item.path) ? linkTarget : undefined" :rel="external(item.path) ? linkRel : undefined">{{ item.title }}</a>
          </li>
        </ul>
      </nav>
      <p class="footer-bottom"><span>以 AGPL-3.0 许可发布</span><span>AnyFlows · 开源项目</span></p>
    </footer>
  </main>
</template>
