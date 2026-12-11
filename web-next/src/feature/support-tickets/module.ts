import { defineModule } from '@/shared/modules'
import { defineNavigation } from '@/shared/navigation'

export default defineModule({
  id: 'supportTickets',
  order: 80,
  navigation: defineNavigation([
    { key: 'supportTickets', title: 'supportTickets.mine', href: '/console/support-tickets', order: 14, section: 'personal', sectionTitle: 'nav.groups.personal', surface: 'user' },
    { key: 'supportTicketsAdmin', title: 'supportTickets.admin', href: '/console/system-settings/support-tickets', order: 75, section: 'platform', sectionTitle: 'nav.sections.site', surface: 'admin' },
  ], { group: 'module', module: 'supportTickets' }),
})
