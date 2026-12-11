import { apiClient } from '@/lib/api'

export type TicketKind = 'support' | 'report'
export type TicketStatus = 'open' | 'closed'
export type TicketTarget =
  | { kind: 'model'; model: string }
  | { kind: 'merchant_service'; pool_id: number; service_id: number; model?: string }

export type Ticket = {
  id: number
  user_id: number
  kind: TicketKind
  status: TicketStatus
  subject: string
  target: (TicketTarget & { label: string }) | null
  created_at: number
  updated_at: number
}

export type TicketMessage = {
  id: number
  author_role: 'user' | 'admin'
  message: string
  created_at: number
}

type TicketDetail = {
  ticket: Ticket
  messages: TicketMessage[]
  next_after_id: number | null
}

type TicketList = { items: Ticket[]; next_before_id: number | null }
type TicketCreate = { kind: TicketKind; subject: string; message: string; target?: TicketTarget }

const security = [{ key: 'bearerAuth', scheme: 'bearer', type: 'http' }] as const
const writeOptions = { security, headers: { 'Content-Type': 'application/json' }, throwOnError: true } as const

export function ticketApi(admin: boolean) {
  const base = admin ? '/api/admin/support-tickets' : '/api/account/support-tickets'

  return {
    async list(status: TicketStatus | '', beforeId?: number, signal?: AbortSignal) {
      const { data } = await apiClient.get<{ 200: TicketList }, unknown, true>({
        url: base, security, signal, throwOnError: true,
        query: { status: status || undefined, before_id: beforeId, limit: 20 },
      })
      return data
    },
    async detail(id: number, afterId?: number, signal?: AbortSignal) {
      const { data } = await apiClient.get<{ 200: TicketDetail }, unknown, true>({
        url: `${base}/${id}`, security, signal, throwOnError: true, query: { after_id: afterId, limit: 50 },
      })
      return data
    },
    async create(body: TicketCreate) {
      const { data } = await apiClient.post<{ 201: TicketDetail }, unknown, true>({ url: base, body, ...writeOptions })
      return data
    },
    async reply(id: number, message: string) {
      await apiClient.post({ url: `${base}/${id}/replies`, body: { message }, ...writeOptions })
    },
    async setStatus(id: number, status: TicketStatus) {
      await apiClient.put({ url: `${base}/${id}/status`, body: { status }, ...writeOptions })
    },
  }
}
