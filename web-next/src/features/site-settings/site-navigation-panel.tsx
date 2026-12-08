import { ArrowDown, ArrowUp, Bell, BookOpen, Bookmark, Bot, BriefcaseBusiness, Building2, CalendarRange, ChartNoAxesCombined, CircleHelp, ClipboardCheck, Cloud, Code2, Command, Cpu, CreditCard, Database, FileText, Folder, Globe2, GraduationCap, Gauge, Headphones, Heart, Home, Info, KeyRound, LayoutDashboard, Link2, ListChecks, LockKeyhole, Mail, Map, Megaphone, MessageSquareText, Monitor, Newspaper, PanelsTopLeft, Phone, Plus, Rocket, Search, Server, Settings2, ShieldCheck, ShoppingBag, Sparkles, Star, Terminal, Trash2, UserRound, UsersRound, Workflow, Wrench, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, Switch } from '@heroui/react'
import { adminWorkspaceItems, userWorkspaceItems } from '@/components/layout/app-navigation-model'
import type { AdminSiteSettings, SiteNavigation, SiteNavigationGroup, SiteNavigationLink } from '@/lib/api/generated/types.gen'
import { siteSettingsErrorCode, useUpdateSiteNavigation } from './site-settings-api'
import { normaliseSidebarLinks, SidebarNavigationEditor } from './sidebar-navigation-editor'

const iconOptions = [
  { key: 'link', Icon: Link2 }, { key: 'globe', Icon: Globe2 }, { key: 'book', Icon: BookOpen },
  { key: 'sparkles', Icon: Sparkles }, { key: 'building', Icon: Building2 },
  { key: 'message', Icon: MessageSquareText }, { key: 'headphones', Icon: Headphones },
  { key: 'shield', Icon: ShieldCheck }, { key: 'chart', Icon: ChartNoAxesCombined },
  { key: 'home', Icon: Home }, { key: 'dashboard', Icon: LayoutDashboard }, { key: 'settings', Icon: Settings2 },
  { key: 'users', Icon: UsersRound }, { key: 'user', Icon: UserRound }, { key: 'briefcase', Icon: BriefcaseBusiness },
  { key: 'calendar', Icon: CalendarRange }, { key: 'card', Icon: CreditCard }, { key: 'key', Icon: KeyRound },
  { key: 'lock', Icon: LockKeyhole }, { key: 'file', Icon: FileText }, { key: 'folder', Icon: Folder },
  { key: 'help', Icon: CircleHelp }, { key: 'info', Icon: Info }, { key: 'bell', Icon: Bell },
  { key: 'mail', Icon: Mail }, { key: 'phone', Icon: Phone }, { key: 'map', Icon: Map },
  { key: 'database', Icon: Database }, { key: 'server', Icon: Server }, { key: 'code', Icon: Code2 },
  { key: 'terminal', Icon: Terminal }, { key: 'bot', Icon: Bot }, { key: 'cpu', Icon: Cpu },
  { key: 'workflow', Icon: Workflow }, { key: 'gauge', Icon: Gauge }, { key: 'rocket', Icon: Rocket },
  { key: 'megaphone', Icon: Megaphone }, { key: 'shopping', Icon: ShoppingBag }, { key: 'monitor', Icon: Monitor },
  { key: 'cloud', Icon: Cloud }, { key: 'bookmark', Icon: Bookmark }, { key: 'graduation', Icon: GraduationCap },
  { key: 'newspaper', Icon: Newspaper }, { key: 'clipboard', Icon: ClipboardCheck }, { key: 'list', Icon: ListChecks },
  { key: 'wrench', Icon: Wrench }, { key: 'search', Icon: Search }, { key: 'star', Icon: Star },
  { key: 'heart', Icon: Heart }, { key: 'zap', Icon: Zap }, { key: 'command', Icon: Command }, { key: 'panels', Icon: PanelsTopLeft },
] as const
const emptyLink = (): SiteNavigationLink => ({ label: '', label_en: null, url: '' })
const normaliseNavigation = (navigation: SiteNavigation): SiteNavigation => ({
  ...navigation,
  sidebar_links: normaliseSidebarLinks(navigation.sidebar_links),
})
const fieldClass = 'h-9 min-w-0 w-full rounded-lg border border-[var(--hairline)] bg-surface-1 px-3 text-sm outline-none focus:border-primary'

const headerItems = [
  ['models', 'landing.nav.models'],
  ['api', 'landing.nav.api'],
  ['status', 'publicStatus.title'],
  ['console', 'nav.console'],
  ['merchantPool', 'nav.sharedPool'],
] as const
const sidebarItems = [...new Set([...userWorkspaceItems, ...adminWorkspaceItems])]

type VisibilityField = 'hidden_header_items' | 'hidden_sidebar_items'

function move<T>(items: T[], index: number, offset: number): T[] {
  const target = index + offset
  if (target < 0 || target >= items.length) return items
  const next = [...items]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export function SiteNavigationPanel({ settings }: { settings: AdminSiteSettings }) {
  const { i18n, t } = useTranslation()
  const en = i18n.resolvedLanguage?.startsWith('en')
  const text = en ? {
    title: 'Navigation', description: 'Choose which built-in items appear and add your own links.',
    headerVisibility: 'Built-in header items', sidebarVisibility: 'Built-in workspace sidebar items',
    visibilityHint: 'These switches control menu visibility. Direct links still use the existing access rules.',
    header: 'Header links', footer: 'Footer groups', sidebar: 'Console sidebar',
    addLink: 'Add link', addGroup: 'Add group', label: 'Label', english: 'English label (optional)',
    url: 'Site path / or HTTPS URL', groupTitle: 'Group title', groupEnglish: 'English title (optional)',
    icon: 'Icon', audience: 'Visibility', all: 'All users', admin: 'Admins only',
    save: 'Save navigation', saving: 'Saving...',
    empty: 'No links yet.', invalid: 'Check names and URLs. Links must start with / or https://; every collapsible menu needs at least one valid link.',
    conflict: 'Settings changed. Refresh the page and review your draft.', failed: 'Could not save navigation.',
    up: 'Move up', down: 'Move down', remove: 'Remove',
  } : {
    title: '自定义导航', description: '管理内置入口的显示和自定义链接。',
    headerVisibility: '内置顶栏入口', sidebarVisibility: '内置工作台侧栏入口',
    visibilityHint: '开关只控制入口是否显示。直接访问页面仍按原有权限校验。',
    header: '顶栏链接', footer: '页脚分组', sidebar: '控制中心侧栏',
    addLink: '添加链接', addGroup: '添加分组', label: '名称', english: '英文名称（可选）',
    url: '站内路径 / 或 HTTPS 地址', groupTitle: '分组名称', groupEnglish: '英文分组名（可选）',
    icon: '图标', audience: '可见范围', all: '所有用户', admin: '仅管理员',
    save: '保存导航', saving: '正在保存...',
    empty: '暂无入口。', invalid: '请检查名称和地址。链接须以 / 或 https:// 开头；折叠菜单至少需要一条有效链接。',
    conflict: '站点设置已更新，请刷新后核对草稿。', failed: '导航保存失败。',
    up: '上移', down: '下移', remove: '删除',
  }
  const [draft, setDraft] = useState<SiteNavigation>(() => normaliseNavigation(settings.navigation))
  const [localError, setLocalError] = useState(false)
  const mutation = useUpdateSiteNavigation()
  useEffect(() => { setDraft(normaliseNavigation(settings.navigation)); setLocalError(false) }, [settings.navigation])

  const setItemVisibility = (field: VisibilityField, key: string, visible: boolean) => {
    setDraft((current) => {
      const hidden = current[field] ?? []
      const next = hidden.filter((item) => item !== key)
      if (!visible) next.push(key)
      return { ...current, [field]: next }
    })
  }
  const visibilityGroup = (field: VisibilityField, title: string, items: ReadonlyArray<readonly [string, string]>) => (
    <fieldset className="min-w-0 rounded-md border border-[var(--hairline)] px-3 pb-1">
      <legend className="px-1 text-sm font-medium">{title}</legend>
      <div className="divide-y divide-[var(--hairline)]">
        {items.map(([key, label]) => {
          const isVisible = !draft[field]?.includes(key)
          return (
            <div key={key} className="flex min-h-10 items-center justify-between gap-3 py-1 text-sm">
              <span>{label}</span>
              <Switch
                aria-label={label}
                size="sm"
                isSelected={isVisible}
                isDisabled={mutation.isPending}
                onValueChange={(visible) => setItemVisibility(field, key, visible)}
              />
            </div>
          )
        })}
      </div>
    </fieldset>
  )

  const updateHeader = (index: number, link: SiteNavigationLink) => setDraft((current) => ({ ...current, header_links: current.header_links.map((item, position) => position === index ? link : item) }))
  const updateGroup = (index: number, group: SiteNavigationGroup) => setDraft((current) => ({ ...current, footer_groups: current.footer_groups.map((item, position) => position === index ? group : item) }))
  const validLink = (link: SiteNavigationLink) => {
    const url = link.url.trim()
    if (!link.label.trim() || !url || url !== link.url) return false
    if (url.startsWith('/')) return !url.startsWith('//') && !/[?#\\]/.test(url)
    try { const parsed = new URL(url); return parsed.protocol === 'https:' && !parsed.username && !parsed.password } catch { return false }
  }
  const save = async () => {
    const sidebarValid = draft.sidebar_links.every((link, index) => {
      if (!link.label.trim()) return false
      const level = link.level ?? 1
      if (!(level >= 1 && level <= 3)) return false
      if (link.kind === 'group') return level === 1 && !link.url && draft.sidebar_links[index + 1]?.level === 2
      if (!validLink(link)) return false
      if (level === 1) return true
      const parent = draft.sidebar_links.slice(0, index).reverse().find((candidate) => (candidate.level ?? 1) === level - 1)
      return Boolean(parent) && (level !== 2 || parent?.kind === 'group')
    })
    if (!sidebarValid || draft.header_links.some((link) => !validLink(link)) || draft.footer_groups.some((group) => !group.title.trim() || group.links.length === 0 || group.links.some((link) => !validLink(link)))) {
      setLocalError(true)
      return
    }
    setLocalError(false)
    try { await mutation.mutateAsync({ navigation: draft, expected_version: settings.version }) } catch { /* 草稿保留 */ }
  }
  const actions = (index: number, count: number, onMove: (offset: number) => void, onRemove: () => void) => <div className="flex shrink-0 gap-1"><Button type="button" variant="light" size="sm" isIconOnly title={text.up} aria-label={text.up} isDisabled={index === 0} onPress={() => onMove(-1)}><ArrowUp /></Button><Button type="button" variant="light" size="sm" isIconOnly title={text.down} aria-label={text.down} isDisabled={index === count - 1} onPress={() => onMove(1)}><ArrowDown /></Button><Button type="button" variant="light" size="sm" isIconOnly title={text.remove} aria-label={text.remove} onPress={onRemove}><Trash2 /></Button></div>
  const linkFields = (link: SiteNavigationLink, update: (value: SiteNavigationLink) => void) => <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-3"><input className={fieldClass} aria-label={text.label} placeholder={text.label} maxLength={64} value={link.label} onChange={(event) => update({ ...link, label: event.target.value })} /><input className={fieldClass} aria-label={text.english} placeholder={text.english} maxLength={64} value={link.label_en ?? ''} onChange={(event) => update({ ...link, label_en: event.target.value || null })} /><input className={fieldClass} aria-label={text.url} placeholder={text.url} maxLength={2048} value={link.url} onChange={(event) => update({ ...link, url: event.target.value })} /></div>

  return <section className="min-w-0 rounded-lg border border-[var(--hairline)] bg-surface-1/55 shadow-[var(--shadow-subtle)]">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] px-4 py-4"><div><h3 className="text-sm font-semibold">{text.title}</h3><p className="mt-1 text-xs text-muted-foreground">{text.description}</p></div><Button type="button" size="sm" isDisabled={mutation.isPending || JSON.stringify(draft) === JSON.stringify(settings.navigation)} onPress={() => void save()}>{mutation.isPending ? text.saving : text.save}</Button></div>
    <div className="grid gap-7 p-4">
      <div className="grid gap-3">
        <p className="text-xs text-muted-foreground">{text.visibilityHint}</p>
        <div className="grid items-start gap-3 sm:grid-cols-2">
          {visibilityGroup('hidden_header_items', text.headerVisibility, headerItems.map(([key, translation]) => [key, t(translation)]))}
          {visibilityGroup('hidden_sidebar_items', text.sidebarVisibility, sidebarItems.map((key) => [key, t(`nav.${key}`)]))}
        </div>
      </div>
      <div><div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-medium">{text.header}</h4><Button type="button" size="sm" variant="flat" isDisabled={draft.header_links.length >= 8} onPress={() => setDraft((current) => ({ ...current, header_links: [...current.header_links, emptyLink()] }))}><Plus />{text.addLink}</Button></div><div className="grid gap-2">{draft.header_links.map((link, index) => <div key={index} className="flex min-w-0 items-start gap-2 rounded-md border border-[var(--hairline)] p-2">{linkFields(link, (value) => updateHeader(index, value))}{actions(index, draft.header_links.length, (offset) => setDraft((current) => ({ ...current, header_links: move(current.header_links, index, offset) })), () => setDraft((current) => ({ ...current, header_links: current.header_links.filter((_, position) => position !== index) })))}</div>)}{draft.header_links.length === 0 && <p className="text-xs text-muted-foreground">{text.empty}</p>}</div></div>
      <div><div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-medium">{text.footer}</h4><Button type="button" size="sm" variant="flat" isDisabled={draft.footer_groups.length >= 4} onPress={() => setDraft((current) => ({ ...current, footer_groups: [...current.footer_groups, { title: '', title_en: null, links: [emptyLink()] }] }))}><Plus />{text.addGroup}</Button></div><div className="grid gap-3">{draft.footer_groups.map((group, groupIndex) => <div key={groupIndex} className="min-w-0 rounded-md border border-[var(--hairline)] p-3"><div className="flex items-start gap-2"><div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2"><input className={fieldClass} aria-label={text.groupTitle} placeholder={text.groupTitle} maxLength={64} value={group.title} onChange={(event) => updateGroup(groupIndex, { ...group, title: event.target.value })} /><input className={fieldClass} aria-label={text.groupEnglish} placeholder={text.groupEnglish} maxLength={64} value={group.title_en ?? ''} onChange={(event) => updateGroup(groupIndex, { ...group, title_en: event.target.value || null })} /></div>{actions(groupIndex, draft.footer_groups.length, (offset) => setDraft((current) => ({ ...current, footer_groups: move(current.footer_groups, groupIndex, offset) })), () => setDraft((current) => ({ ...current, footer_groups: current.footer_groups.filter((_, position) => position !== groupIndex) })))}</div><div className="mt-3 grid gap-2">{group.links.map((link, linkIndex) => <div key={linkIndex} className="flex min-w-0 items-start gap-2">{linkFields(link, (value) => updateGroup(groupIndex, { ...group, links: group.links.map((item, position) => position === linkIndex ? value : item) }))}{actions(linkIndex, group.links.length, (offset) => updateGroup(groupIndex, { ...group, links: move(group.links, linkIndex, offset) }), () => updateGroup(groupIndex, { ...group, links: group.links.filter((_, position) => position !== linkIndex) }))}</div>)}<Button type="button" size="sm" variant="light" className="justify-self-start" isDisabled={group.links.length >= 6} onPress={() => updateGroup(groupIndex, { ...group, links: [...group.links, emptyLink()] })}><Plus />{text.addLink}</Button></div></div>)}{draft.footer_groups.length === 0 && <p className="text-xs text-muted-foreground">{text.empty}</p>}</div></div>
      <div><h4 className="mb-3 text-sm font-medium">{text.sidebar}</h4><SidebarNavigationEditor links={draft.sidebar_links} onChange={(sidebar_links) => setDraft((current) => ({ ...current, sidebar_links }))} icons={iconOptions} en={en} /></div>
      {(localError || mutation.isError) && <p role="alert" className="text-sm text-destructive">{localError ? text.invalid : siteSettingsErrorCode(mutation.error) === 'site_settings_conflict' ? text.conflict : text.failed}</p>}
    </div>
  </section>
}
