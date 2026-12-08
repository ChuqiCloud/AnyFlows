import { useState, type ReactNode } from 'react'
import { Button, Drawer, DrawerContent } from '@heroui/react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

import { useAppNavigationItems } from '@/components/layout/app-navigation'
import { NavigationSectionSwitcher } from '@/components/layout/navigation-section-switcher'
import { AnnouncementStrip } from '@/features/announcements/announcement-strip'
import { usePublicSiteSettings } from '@/features/site-settings/site-settings-api'
import type { SessionUser } from '@/lib/api/generated/types.gen'
import { findSidebarFirstHref, findSidebarParentKeysByPath, findSidebarSectionKeyByPath, ModuleShell, ModuleSidebarLayoutContainer } from '@/shared/app-shell'
import { Navbar } from '@/shared/nav'

/** 站点名取不到时的兜底品牌名。 */
const FALLBACK_SITE_NAME = 'AnyFlows'

/*
 * 侧栏表面用页面底色，而不是 acmeidc 原件默认的 bg-content1（HeroUI 的内容面板色）：
 * 内容区一短，侧栏整列的底色会和下方页面底色直接并排，两种白看上去就很突兀。
 * acmeidc 的浅色主题里 background 与 content1 同为纯白，本来就不存在这个差异。
 * 层次改由边框和卡片（bg-card）承担。
 */
const SIDEBAR_CONTAINER_CLASS = 'h-full border-r border-divider w-60 flex flex-col bg-background'

/*
 * AnyFlows 原实现里分组标题与条目图标左对齐；HeroUI 的 ListboxSection 默认标题缩进是 pl-1，
 * 比条目的内边距少 8px，标题会贴到侧栏最左侧。这里补成与条目一致的 12px。
 */
const SIDEBAR_SECTION_CLASSES = { heading: 'pl-3' }

type AppShellProps = {
  children: ReactNode
  currentUser: SessionUser
  onLogout: () => void
}

/** 控制台外壳直接挂载 acmeidc 原件：Header 用 Navbar，侧栏用 ModuleSidebarLayoutContainer。 */
export function AppShell({ children, currentUser, onLogout }: AppShellProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [navigationOpen, setNavigationOpen] = useState(false)
  const items = useAppNavigationItems(currentUser.role)
  const siteQuery = usePublicSiteSettings()
  // 侧栏标题与 Header 品牌同名：属于外壳级常量，不随页面变化。
  const title = siteQuery.data?.site_name ?? FALLBACK_SITE_NAME

  /*
   * 侧栏内容完全由路由派生，不额外存状态：选板块直接进那个板块的首个页面，
   * 侧栏与正文不会出现“看着是 A 板块、内容却是 B 页面”的错位。
   */
  const navigationPath = pathname === '/console/channel-models' ? '/console/channels' : pathname
  const hasSidebar = items.length > 0
  const activeSectionKey = findSidebarSectionKeyByPath(items, navigationPath)
  const expandedKeys = findSidebarParentKeysByPath(items, navigationPath)
  const openSection = (key: string) => {
    const href = findSidebarFirstHref(items, key)

    if (href) {
      navigate(href)
      setNavigationOpen(false)
    }
  }

  const sidebar = (mobile = false) => (
    <ModuleSidebarLayoutContainer
      containerClassName={mobile ? 'flex h-full w-full flex-col bg-background' : SIDEBAR_CONTAINER_CLASS}
      defaultSelectedKey="overview"
      defaultExpandedKeys={expandedKeys}
      selectionPath={navigationPath}
      headerAction={(
        <div className="flex items-center gap-1">
          <NavigationSectionSwitcher
            ariaLabel={t('nav.sectionSwitcher')}
            sections={items.map((item) => ({ key: item.key, title: item.title }))}
            value={activeSectionKey}
            onChange={openSection}
          />
          {mobile ? <Button isIconOnly size="sm" variant="light" aria-label={t('shell.collapse')} onPress={() => setNavigationOpen(false)}><X className="size-4" aria-hidden="true" /></Button> : null}
        </div>
      )}
      items={items.filter((item) => item.key === activeSectionKey)}
      sectionClasses={SIDEBAR_SECTION_CLASSES}
      title={title}
      onNavigate={() => setNavigationOpen(false)}
    />
  )

  return (
    <>
      {/* 内容区铺满可用宽度，内边距留在滚动容器上，滚动时留白不跟着跳。 */}
      <ModuleShell
        contentClassName="min-w-0 flex-1 overflow-auto px-4 py-4 md:px-5"
        navbar={<Navbar currentUser={currentUser} onLogout={onLogout} onOpenNavigation={hasSidebar ? () => setNavigationOpen(true) : undefined} />}
        sidebarClassName="hidden shrink-0 md:block"
        sidebar={hasSidebar ? sidebar() : undefined}
      >
        <AnnouncementStrip />
        <div className="w-full">{children}</div>
      </ModuleShell>
      {/* 手机端沿用 acmeidc 的抽屉导航：整屏高度、底部留出安全区，抽屉宽度不超过视口。 */}
      <Drawer hideCloseButton isOpen={hasSidebar && navigationOpen} placement="left" size="xs" onClose={() => setNavigationOpen(false)}>
        <DrawerContent className="h-dvh max-w-[min(20rem,calc(100vw-2rem))] pb-[env(safe-area-inset-bottom)]" aria-label={t('nav.label')}>
          {sidebar(true)}
        </DrawerContent>
      </Drawer>
    </>
  )
}
