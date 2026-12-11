import { createModuleRouteMetaResolver } from '@/shared/modules'
import { lazyRoute, type AppRouteObject } from '@/shared/router'
import supportTicketsModule from './module'

const routeMeta = createModuleRouteMetaResolver(supportTicketsModule, { requireAuth: true })
const userPath = '/console/support-tickets'
const adminPath = '/console/system-settings/support-tickets'

export const supportTicketsRoutes: AppRouteObject[] = [
  { path: userPath, element: lazyRoute(() => import('@/features/support-tickets/support-tickets-page'), 'SupportTicketsPage'), meta: routeMeta(userPath) },
  { path: adminPath, element: lazyRoute(() => import('@/features/support-tickets/support-tickets-page'), 'AdminSupportTicketsPage'), meta: { ...routeMeta(adminPath), surface: 'admin' } },
]
