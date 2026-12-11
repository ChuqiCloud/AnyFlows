import { Flag } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { getManagementSessionToken } from '@/lib/api/session-token'
import { resolveLoginPath } from '@/shared/auth/kernel'
import type { TicketTarget } from './support-tickets-api'

export function TicketReportLink({ target }: { target: TicketTarget }) {
  const { t } = useTranslation()
  const query = new URLSearchParams({ new: 'report' })
  if (target.kind === 'merchant_service') {
    query.set('pool_id', String(target.pool_id))
    query.set('service_id', String(target.service_id))
  }
  if (target.model) query.set('model', target.model)

  const path = `/console/support-tickets?${query}`
  const label = t(target.kind === 'merchant_service' && !target.model
    ? 'supportTickets.reportService'
    : 'supportTickets.reportModel')
  return (
    <Link
      className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-sm px-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-primary"
      to={getManagementSessionToken() ? path : resolveLoginPath(path)}
    >
      <Flag className="size-3.5" aria-hidden="true" />
      {label}
    </Link>
  )
}
