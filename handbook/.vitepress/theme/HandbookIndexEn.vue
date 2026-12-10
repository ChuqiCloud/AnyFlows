<script setup>
import { withBase } from 'vitepress'
import { ArrowRight, BookOpen, Cable, Coins, KeyRound, PackageOpen, Puzzle, Server, Stethoscope, Users } from 'lucide-vue-next'
import ParticleStage from './ParticleStage.vue'

const steps = [
  { no: '01', name: 'Install', note: 'Download a release and deploy it locally or on a server', icon: PackageOpen, link: '/en/install/download' },
  { no: '02', name: 'Add a channel', note: 'Enter upstream credentials and configure the models', icon: Cable, link: '/en/admin/channel' },
  { no: '03', name: 'Pricing and groups', note: 'Set model prices and groups, then issue a model key', icon: Coins, link: '/en/admin/pricing' },
  { no: '04', name: 'Send a request', note: 'Call the API with the model key and check the reply', icon: KeyRound, link: '/en/guide/first-call' },
]

const sections = [
  { name: 'Get started', icon: BookOpen, note: 'Model keys, the first call, client setup and usage lookup.', links: [
    ['First call', '/en/guide/first-call'],
    ['Try in browser', '/en/guide/playground'],
    ['Connect clients', '/en/guide/clients'],
    ['Wallet and usage', '/en/guide/usage'],
    ['Shared pools', '/en/guide/merchant'],
  ] },
  { name: 'Install and maintain', icon: Server, note: 'Release selection, desktop, Linux and Docker deployment, upgrade and backup.', links: [
    ['Choose a release', '/en/install/download'],
    ['Desktop', '/en/install/desktop'],
    ['Linux', '/en/install/linux'],
    ['Deploy with Docker', '/en/install/docker'],
    ['Admin and domain', '/en/install/site'],
    ['Backup and upgrade', '/en/install/upgrade'],
  ] },
  { name: 'Manage the site', icon: Users, note: 'Channels, model pricing, accounts and site settings.', links: [
    ['Channels', '/en/admin/channel'],
    ['Pricing and groups', '/en/admin/pricing'],
    ['Accounts and site', '/en/admin/accounts'],
    ['Troubleshooting', '/en/admin/troubleshooting'],
  ] },
  { name: 'Developer reference', icon: Puzzle, note: 'API reference, system tokens and plugin development.', links: [
    ['API reference', '/en/reference/'],
    ['System tokens', '/en/reference/tokens'],
    ['Install plugins', '/en/plugins/install'],
    ['Develop plugins', '/en/plugins/develop'],
  ] },
]

const footerColumns = [
  { name: 'Handbook', links: [
    { title: 'First call', path: '/en/guide/first-call' },
    { title: 'Choose a release', path: '/en/install/download' },
    { title: 'Deploy with Docker', path: '/en/install/docker' },
    { title: 'Channels', path: '/en/admin/channel' },
    { title: 'API reference', path: '/en/reference/' },
  ] },
  { name: 'Project', links: [
    { title: 'GitHub repository', path: 'https://github.com/ChuqiCloud/AnyFlows' },
    { title: 'Releases', path: 'https://github.com/ChuqiCloud/AnyFlows/releases' },
    { title: 'Issues', path: 'https://github.com/ChuqiCloud/AnyFlows/issues' },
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
      <h1><span>AnyFlows</span> Handbook</h1>
      <p class="hero-lead">How to install AnyFlows, add channels, set prices, call models and build plugins.</p>
      <div class="entry-links">
        <a class="primary" :href="withBase('/en/install/download.html')"><PackageOpen :size="18" /> Install AnyFlows <ArrowRight :size="16" /></a>
        <a class="start" :href="withBase('/en/guide/first-call.html')"><BookOpen :size="18" /> Read the guide</a>
      </div>
    </section>

    <figure class="showcase">
      <img
        class="showcase-shot"
        :src="withBase('/showcase-models.jpg')"
        alt="The AnyFlows model catalog: filter models by provider and read input, output and cache prices"
        width="2880"
        height="1880"
        fetchpriority="high"
      />
    </figure>

    <section class="pathway" aria-labelledby="pathway">
      <header class="section-head">
        <h2 id="pathway">Deployment steps</h2>
        <p>Complete these four steps in order and the site serves API traffic.</p>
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
        <h2 id="directory">Read by topic</h2>
        <p>The handbook is organized into four parts.</p>
      </header>
      <div class="subjects">
        <section v-for="section in sections" :key="section.name">
          <h3><component :is="section.icon" :size="18" />{{ section.name }}</h3>
          <p class="subject-note">{{ section.note }}</p>
          <ul><li v-for="[title, path] in section.links" :key="path"><a :href="href(path)">{{ title }}<ArrowRight :size="14" aria-hidden="true" /></a></li></ul>
        </section>
      </div>
    </section>

    <a class="diagnose" :href="withBase('/en/admin/troubleshooting.html')"><Stethoscope :size="20" /> Calls failing or the service misbehaving<span>Open troubleshooting</span><ArrowRight :size="16" /></a>

    <footer class="manual-footer">
      <div class="footer-brand">
        <img :src="withBase('/mark.svg')" alt="AnyFlows" width="28" height="28" />
        <strong>AnyFlows</strong>
        <p>AnyFlows is an AI model aggregation and distribution system. It unifies models from many providers behind one API and runs on your own servers.</p>
      </div>
      <nav v-for="column in footerColumns" :key="column.name" :aria-label="column.name">
        <h3>{{ column.name }}</h3>
        <ul>
          <li v-for="item in column.links" :key="item.path">
            <a :href="href(item.path)" :target="external(item.path) ? linkTarget : undefined" :rel="external(item.path) ? linkRel : undefined">{{ item.title }}</a>
          </li>
        </ul>
      </nav>
      <p class="footer-bottom"><span>Released under AGPL-3.0</span><span>AnyFlows · open source</span></p>
    </footer>
  </main>
</template>
