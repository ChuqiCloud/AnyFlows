<script setup>
import { withBase } from 'vitepress'
import { ArrowRight, BookOpen, Cable, Coins, KeyRound, Network, PackageOpen, Puzzle, Server, Stethoscope, Terminal, Users } from 'lucide-vue-next'

const sections = [
  { name: '安装与维护', icon: Server, links: [['选择适合电脑或服务器的发行包', '/install/download'], ['在 Linux 上配置常驻服务', '/install/linux'], ['备份数据与更新版本', '/install/upgrade']] },
  { name: '模型与费用', icon: Coins, links: [['连接聊天客户端或 SDK', '/guide/clients'], ['查余额、用量和扣费明细', '/guide/usage'], ['从商户共享池选服务', '/guide/merchant']] },
  { name: '站点管理', icon: Users, links: [['添加渠道和上游凭据', '/admin/channel'], ['为分组设置模型与价格', '/admin/pricing'], ['配置注册、邮件与导航', '/admin/accounts']] },
  { name: '接口与插件', icon: Puzzle, links: [['查接口参数与返回值', '/reference/'], ['给脚本签发系统令牌', '/reference/tokens'], ['测试并打包第一个插件', '/plugins/develop']] },
]
const steps = [
  { name: '应用', note: '携带模型 Key', icon: Terminal, link: '/guide/clients' },
  { name: 'AnyFlows', note: '认证与选路', icon: Network, link: '/admin/pricing' },
  { name: '上游渠道', note: '执行模型请求', icon: Cable, link: '/admin/channel' },
]
</script>

<template>
  <main class="manual">
    <header class="manual-intro">
      <h1><span>AnyFlows</span> 使用手册</h1>
      <p>从第一条模型请求，到自己的 API 站点。</p>
      <div class="entry-links">
        <a class="start" :href="withBase('/guide/first-call.html')"><KeyRound :size="18" /> 调用第一个模型 <ArrowRight :size="16" /></a>
        <a :href="withBase('/install/download.html')"><PackageOpen :size="18" /> 安装 AnyFlows <ArrowRight :size="16" /></a>
      </div>
    </header>
    <section class="journey" aria-label="一次模型调用的路径">
      <h2>一次请求经过哪里？</h2>
      <ol><li v-for="step in steps" :key="step.name">
        <a :href="withBase(step.link + '.html')"><component :is="step.icon" :size="23" aria-hidden="true" /><span><strong>{{ step.name }}</strong><small>{{ step.note }}</small></span></a>
      </li></ol>
    </section>
    <section class="manual-directory" aria-labelledby="directory">
      <h2 id="directory"><BookOpen :size="20" /> 按主题阅读</h2>
      <div class="subjects">
        <section v-for="section in sections" :key="section.name">
          <h3><component :is="section.icon" :size="18" aria-hidden="true" />{{ section.name }}</h3>
          <ul><li v-for="[title, path] in section.links" :key="path"><a :href="withBase(path.endsWith('/') ? path : path + '.html')">{{ title }}<ArrowRight :size="14" aria-hidden="true" /></a></li></ul>
        </section>
      </div>
    </section>
    <a class="diagnose" :href="withBase('/admin/troubleshooting.html')"><Stethoscope :size="20" /> 调用失败或服务无法启动？<span>查看故障排查</span><ArrowRight :size="16" /></a>
  </main>
</template>
