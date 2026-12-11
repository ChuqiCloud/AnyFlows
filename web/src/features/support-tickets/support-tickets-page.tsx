import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Plus, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { apiClient } from '@/lib/api'

type Status = 'open' | 'closed'
type Kind = 'support' | 'report'
type Target = { kind: 'model'; model: string } | { kind: 'merchant_service'; pool_id: number; service_id: number; model?: string }
type Ticket = {
  id: number
  user_id: number
  kind: Kind
  status: Status
  subject: string
  target?: (Target & { label: string }) | null
  updated_at: number
}
type TicketList = { items: Ticket[]; next_before_id?: number | null }
type Message = { id: number; author_role: 'user' | 'admin'; message: string; created_at: number }
type TicketDetail = { ticket: Ticket; messages: Message[]; next_after_id?: number | null }
type CreateTicket = { kind: Kind; subject: string; message: string; target?: Target }
type PoolPage<T> = { items: T[]; page: number; page_size: number; total: number }
type MerchantPool = { id: number; name: string }
type MerchantService = { id: number; name: string; merchant_name: string; models: { model: string }[] }

const security = [{ key: 'bearerAuth', scheme: 'bearer', type: 'http' }] as const
const jsonOptions = { security, throwOnError: true, headers: { 'Content-Type': 'application/json' } } as const
const selectClass = 'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm'

function positiveId(value: string) {
  const id = Number(value)
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : undefined
}

async function merchantDirectory<T>(url: string, signal: AbortSignal, page?: number) {
  return (await apiClient.get<{ 200: T }, unknown, true>({
    url, security, signal, throwOnError: true, query: page ? { page, page_size: 100 } : undefined,
  })).data
}

function nextPage<T>(entry: PoolPage<T>) {
  return entry.page * entry.page_size < entry.total ? entry.page + 1 : undefined
}

export function SupportTicketsPage({ admin }: { admin: boolean }) {
  const { t, i18n } = useTranslation()
  const client = useQueryClient()
  const base = admin ? '/api/admin/support-tickets' : '/api/account/support-tickets'
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const report = !admin && params.get('new') === 'report'
  const [filter, setFilter] = useState<Status | ''>(admin ? 'open' : '')
  const [creating, setCreating] = useState(report)
  const [selected, setSelected] = useState<number>()
  const list = useInfiniteQuery({
    queryKey: [base, 'list', filter],
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam, signal }) => (await apiClient.get<{ 200: TicketList }, unknown, true>({
      url: base, security, signal, throwOnError: true,
      query: { status: filter || undefined, before_id: pageParam, limit: 25 },
    })).data,
    getNextPageParam: (page) => page.next_before_id ?? undefined,
  })
  const create = useMutation({
    mutationFn: async (body: CreateTicket) => (await apiClient.post<{ 201: TicketDetail }, unknown, true>({
      ...jsonOptions, url: base, body,
    })).data,
    onSuccess: (detail) => {
      setSelected(detail.ticket.id)
      setCreating(false)
      void client.invalidateQueries({ queryKey: [base] })
    },
  })
  const tickets = list.data?.pages.flatMap((page) => page.items) ?? []
  const formatDate = (seconds: number) => new Date(seconds * 1000).toLocaleString(i18n.resolvedLanguage)

  if (creating) {
    return <TicketForm report={report} params={params} pending={create.isPending} failed={create.isError}
      onCancel={() => { create.reset(); setCreating(false) }} onSubmit={(body) => create.mutate(body)} />
  }
  if (selected !== undefined) {
    return <TicketThread base={base} id={selected} formatDate={formatDate} onBack={() => setSelected(undefined)} />
  }
  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">{t(admin ? 'nav.adminSupportTickets' : 'nav.supportTickets')}</h1>
        <div className="flex items-center gap-2">
          <select className={selectClass} aria-label={t('supportTickets.status')} value={filter}
            onChange={(event) => setFilter(event.target.value as Status | '')}>
            <option value="">{t('supportTickets.all')}</option>
            <option value="open">{t('supportTickets.open')}</option>
            <option value="closed">{t('supportTickets.closed')}</option>
          </select>
          {!admin && <Button onClick={() => { create.reset(); setCreating(true) }}><Plus aria-hidden="true" />{t('supportTickets.create')}</Button>}
        </div>
      </header>
      {list.isPending && <p role="status" className="text-sm text-muted-foreground">{t('supportTickets.loading')}</p>}
      {list.isError && <div role="alert" className="flex items-center gap-3 text-sm">
        {t('supportTickets.loadFailed')} <Button variant="secondary" size="sm" onClick={() => void list.refetch()}>{t('supportTickets.retry')}</Button>
      </div>}
      {list.isSuccess && tickets.length === 0 && <p className="border-t border-border py-8 text-sm text-muted-foreground">{t('supportTickets.empty')}</p>}
      <ul className="divide-y divide-border">
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <button type="button" onClick={() => setSelected(ticket.id)} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-md px-2 py-3 text-left hover:bg-surface-2 focus-visible:outline-ring">
              <span className="min-w-0 flex-1 break-words">
                <span className="block text-sm font-medium">#{ticket.id} {ticket.subject}</span>
                <span className="block text-xs text-muted-foreground">
                  {t(`supportTickets.${ticket.kind}`)} · {formatDate(ticket.updated_at)}
                  {admin && <> · {t('supportTickets.userId', { id: ticket.user_id })}</>}
                </span>
                {ticket.target && <span className="block text-xs text-muted-foreground">{ticket.target.label}</span>}
              </span>
              <Badge>{t(`supportTickets.${ticket.status}`)}</Badge>
            </button>
          </li>
        ))}
      </ul>
      {list.hasNextPage && <Button variant="secondary" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>{t('supportTickets.more')}</Button>}
    </section>
  )
}

function TicketForm({ report, params, pending, failed, onCancel, onSubmit }: {
  report: boolean; params: URLSearchParams; pending: boolean; failed: boolean
  onCancel: () => void; onSubmit: (body: CreateTicket) => void
}) {
  const { t } = useTranslation()
  const initialPool = params.get('pool_id') ?? ''
  const initialService = params.get('service_id') ?? ''
  const initialModel = params.get('model') ?? ''
  const [kind, setKind] = useState<Kind>(report ? 'report' : 'support')
  const [targetKind, setTargetKind] = useState<Target['kind'] | ''>(initialService || initialPool ? 'merchant_service' : initialModel ? 'model' : '')
  const [pool, setPool] = useState(initialPool)
  const [service, setService] = useState(initialService)
  const [model, setModel] = useState(initialModel)
  const catalogPoolId = targetKind === 'merchant_service' ? positiveId(pool) : undefined
  const catalogServiceId = positiveId(service)
  const pools = useInfiniteQuery({
    queryKey: ['ticket-merchant-pools'],
    enabled: targetKind === 'merchant_service',
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => merchantDirectory<PoolPage<MerchantPool>>('/api/merchant-pools', signal, pageParam),
    getNextPageParam: nextPage,
  })
  const services = useInfiniteQuery({
    queryKey: ['ticket-merchant-services', catalogPoolId],
    enabled: catalogPoolId !== undefined,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => merchantDirectory<PoolPage<MerchantService>>(`/api/merchant-pools/${catalogPoolId}/services`, signal, pageParam),
    getNextPageParam: nextPage,
  })
  const poolItems = pools.data?.pages.flatMap((page) => page.items) ?? []
  const serviceItems = services.data?.pages.flatMap((page) => page.items) ?? []
  const selectedService = serviceItems.find((item) => item.id === catalogServiceId)
  const detail = useQuery({
    queryKey: ['ticket-merchant-service', catalogPoolId, catalogServiceId],
    enabled: catalogPoolId !== undefined && catalogServiceId !== undefined && !selectedService,
    queryFn: ({ signal }) => merchantDirectory<MerchantService>(`/api/merchant-pools/${catalogPoolId}/services/${catalogServiceId}`, signal),
  })
  const currentService = selectedService ?? detail.data
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [invalid, setInvalid] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const poolId = positiveId(pool)
    const serviceId = positiveId(service)
    let target: Target | undefined
    if (targetKind === 'model' && model.trim()) target = { kind: 'model', model: model.trim() }
    if (targetKind === 'merchant_service' && poolId && serviceId) {
      target = { kind: 'merchant_service', pool_id: poolId, service_id: serviceId, model: model.trim() || undefined }
    }
    if (pending || !subject.trim() || !message.trim() || ((targetKind || kind === 'report') && !target)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    onSubmit({ kind, subject: subject.trim(), message: message.trim(), target })
  }
  return (
    <form className="max-w-3xl space-y-4" onSubmit={submit}>
      <Button type="button" variant="ghost" onClick={onCancel}><ChevronLeft aria-hidden="true" />{t('supportTickets.back')}</Button>
      <h1 className="text-lg font-semibold">{t(kind === 'report' ? 'supportTickets.report' : 'supportTickets.create')}</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm"><span>{t('supportTickets.kind')}</span>
          <select className={selectClass} value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
            <option value="support">{t('supportTickets.support')}</option>
            <option value="report">{t('supportTickets.report')}</option>
          </select>
        </label>
        <label className="space-y-1 text-sm"><span>{t('supportTickets.target')}</span>
          <select className={selectClass} value={targetKind} onChange={(event) => {
            setTargetKind(event.target.value as Target['kind'] | '')
            setModel('')
          }}>
            <option value="">{t('supportTickets.noTarget')}</option>
            <option value="model">{t('supportTickets.model')}</option>
            <option value="merchant_service">{t('supportTickets.merchantService')}</option>
          </select>
        </label>
      </div>
      {targetKind === 'merchant_service' && <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <label className="space-y-1 text-sm"><span>{t('supportTickets.pool')}</span>
            <select required className={selectClass} value={pool} onChange={(event) => {
              setPool(event.target.value)
              setService('')
              setModel('')
            }}>
              <option value="">{t('supportTickets.choosePool')}</option>
              {pool && !poolItems.some((item) => item.id === catalogPoolId) && <option value={pool}>#{pool}</option>}
              {poolItems.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {pools.hasNextPage && <Button type="button" size="sm" variant="secondary" disabled={pools.isFetchingNextPage} onClick={() => void pools.fetchNextPage()}>{t('supportTickets.more')}</Button>}
          {pools.isError && <Button type="button" size="sm" variant="secondary" onClick={() => void pools.refetch()}>{t('supportTickets.retry')}</Button>}
        </div>
        <div className="grid gap-2">
          <label className="space-y-1 text-sm"><span>{t('supportTickets.merchantService')}</span>
            <select required disabled={!catalogPoolId} className={selectClass} value={service} onChange={(event) => {
              setService(event.target.value)
              setModel('')
            }}>
              <option value="">{t('supportTickets.chooseService')}</option>
              {service && !selectedService && <option value={service}>{currentService ? `${currentService.merchant_name} / ${currentService.name}` : `#${service}`}</option>}
              {serviceItems.map((item) => <option key={item.id} value={item.id}>{item.merchant_name} / {item.name}</option>)}
            </select>
          </label>
          {services.hasNextPage && <Button type="button" size="sm" variant="secondary" disabled={services.isFetchingNextPage} onClick={() => void services.fetchNextPage()}>{t('supportTickets.more')}</Button>}
          {services.isError && <Button type="button" size="sm" variant="secondary" onClick={() => void services.refetch()}>{t('supportTickets.retry')}</Button>}
        </div>
      </div>}
      {targetKind === 'merchant_service' && service && <label className="block space-y-1 text-sm"><span>{t('supportTickets.optionalModel')}</span>
        <select className={selectClass} value={model} onChange={(event) => setModel(event.target.value)}>
          <option value="">{t('supportTickets.noModel')}</option>
          {model && !currentService?.models.some((item) => item.model === model) && <option value={model}>{model}</option>}
          {currentService?.models.map((item) => <option key={item.model} value={item.model}>{item.model}</option>)}
        </select>
      </label>}
      {targetKind === 'model' && <label className="block space-y-1 text-sm"><span>{t('supportTickets.model')}</span>
        <Input required maxLength={256} value={model} onChange={(event) => setModel(event.target.value)} />
      </label>}
      <label className="block space-y-1 text-sm"><span>{t('supportTickets.subject')}</span>
        <Input required maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} />
      </label>
      <label className="block space-y-1 text-sm"><span>{t('supportTickets.message')}</span>
        <Textarea required rows={6} maxLength={8000} value={message} onChange={(event) => setMessage(event.target.value)} />
      </label>
      {invalid && <p role="alert" className="text-sm text-destructive">{t('supportTickets.invalid')}</p>}
      {failed && <p role="alert" className="text-sm text-destructive">{t('supportTickets.saveFailed')}</p>}
      <Button type="submit" disabled={pending}><Send aria-hidden="true" />{t('supportTickets.submit')}</Button>
    </form>
  )
}

function TicketThread({ base, id, formatDate, onBack }: {
  base: string; id: number; formatDate: (seconds: number) => string; onBack: () => void
}) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const url = `${base}/${id}`
  const [message, setMessage] = useState('')
  const detail = useInfiniteQuery({
    queryKey: [base, 'detail', id],
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam, signal }) => (await apiClient.get<{ 200: TicketDetail }, unknown, true>({
      url, security, signal, throwOnError: true, query: { after_id: pageParam, limit: 50 },
    })).data,
    getNextPageParam: (page) => page.next_after_id ?? undefined,
  })
  const refresh = () => client.invalidateQueries({ queryKey: [base] })
  const reply = useMutation({
    mutationFn: async (body: string) => {
      await apiClient.post({ ...jsonOptions, url: `${url}/replies`, body: { message: body } })
    },
    onSuccess: async () => { setMessage(''); await refresh() },
  })
  const status = useMutation({
    mutationFn: async (value: Status) => {
      await apiClient.put({ ...jsonOptions, url: `${url}/status`, body: { status: value } })
    },
    onSuccess: refresh,
  })
  const ticket = detail.data?.pages[0]?.ticket
  const messages = detail.data?.pages.flatMap((page) => page.messages) ?? []
  return (
    <section className="max-w-3xl space-y-4">
      <Button variant="ghost" onClick={onBack}><ChevronLeft aria-hidden="true" />{t('supportTickets.back')}</Button>
      {detail.isPending && <p role="status" className="text-sm text-muted-foreground">{t('supportTickets.loading')}</p>}
      {detail.isError && <div role="alert" className="flex items-center gap-3 text-sm">
        {t('supportTickets.loadFailed')} <Button variant="secondary" size="sm" onClick={() => void detail.refetch()}>{t('supportTickets.retry')}</Button>
      </div>}
      {ticket && <>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 break-words">
            <h1 className="text-lg font-semibold">#{ticket.id} {ticket.subject}</h1>
            {ticket.target && <p className="text-sm text-muted-foreground">{t('supportTickets.target')} · {ticket.target.label}</p>}
          </div>
          <Badge>{t(`supportTickets.${ticket.status}`)}</Badge>
          <Button variant="secondary" disabled={status.isPending || reply.isPending}
            onClick={() => status.mutate(ticket.status === 'open' ? 'closed' : 'open')}>
            {t(ticket.status === 'open' ? 'supportTickets.close' : 'supportTickets.reopen')}
          </Button>
        </header>
        <ol className="divide-y divide-border border-y border-border">
          {messages.map((entry) => <li key={entry.id} className="space-y-1 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{t(`supportTickets.author.${entry.author_role}`)}</span>
              <time dateTime={new Date(entry.created_at * 1000).toISOString()}>{formatDate(entry.created_at)}</time>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm">{entry.message}</p>
          </li>)}
        </ol>
        {detail.hasNextPage && <Button variant="secondary" disabled={detail.isFetchingNextPage} onClick={() => void detail.fetchNextPage()}>{t('supportTickets.more')}</Button>}
        {ticket.status === 'open' && <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault()
          if (message.trim() && !reply.isPending && !status.isPending) reply.mutate(message.trim())
        }}>
          <label className="block space-y-1 text-sm"><span>{t('supportTickets.reply')}</span>
            <Textarea required rows={4} maxLength={8000} value={message} onChange={(event) => setMessage(event.target.value)} />
          </label>
          <Button type="submit" disabled={!message.trim() || reply.isPending || status.isPending}><Send aria-hidden="true" />{t('supportTickets.send')}</Button>
        </form>}
        {(reply.isError || status.isError) && <p role="alert" className="text-sm text-destructive">{t('supportTickets.saveFailed')}</p>}
      </>}
    </section>
  )
}
