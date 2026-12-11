import { Button, Chip, Input, Skeleton, Textarea } from '@heroui/react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'

import { useMerchantCatalogDetail, useMerchantPools, useMerchantRouteCatalog } from '@/features/merchant-pool/merchant-pool-api'
import { usePublicMerchantService } from '@/features/merchant-pool/public-merchant-pool-api'

import { ticketApi, type Ticket, type TicketKind, type TicketStatus, type TicketTarget } from './support-tickets-api'

const fieldClass = 'min-h-10 w-full rounded-lg border border-[var(--hairline)] bg-background px-2.5 text-sm'
const panelClass = 'min-w-0 rounded-lg border border-[var(--hairline)] p-4'
const noId = undefined as number | undefined

function positiveId(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

function formatDate(timestamp: number, language: string) {
  return new Date(timestamp * 1000).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })
}

function TicketStatusChip({ status }: { status: TicketStatus }) {
  const { t } = useTranslation()
  return <Chip size="sm" variant="flat" color={status === 'open' ? 'primary' : 'default'}>{t(`supportTickets.status.${status}`)}</Chip>
}

export function SupportTicketsPage() {
  return <TicketWorkspace admin={false} />
}

export function AdminSupportTicketsPage() {
  return <TicketWorkspace admin />
}

function TicketWorkspace({ admin }: { admin: boolean }) {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const [status, setStatus] = useState<TicketStatus | ''>('')
  const selected = positiveId(params.get('id'))
  const creation = !admin ? params.get('new') : null
  const api = ticketApi(admin)
  const query = useInfiniteQuery({
    queryKey: ['support-tickets', admin, status],
    gcTime: 0,
    enabled: !creation && !selected,
    initialPageParam: noId,
    queryFn: ({ pageParam, signal }) => api.list(status, pageParam, signal),
    getNextPageParam: (page) => page.next_before_id ?? undefined,
  })
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  const showTicket = (id: number) => setParams({ id: String(id) })
  const goBack = () => setParams({})

  return (
    <div className="grid gap-4 p-1">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-4">
        <h1 className="text-xl font-semibold">{t(admin ? 'supportTickets.admin' : 'supportTickets.mine')}</h1>
        {!admin && !creation && (
          <Button color="primary" size="sm" onPress={() => setParams({ new: 'support' })}>
            <Plus className="size-4" aria-hidden="true" />{t('supportTickets.create')}
          </Button>
        )}
      </header>
      {creation || selected ? (
        <div className="grid min-w-0 gap-3">
          <Button className="w-fit px-1" size="sm" variant="light" onPress={goBack}>
            <ArrowLeft className="size-4" aria-hidden="true" />{t('supportTickets.back')}
          </Button>
          {creation
            ? <CreateTicket key={params.toString()} params={params} onCreated={showTicket} />
            : selected && <TicketConversation key={selected} id={selected} admin={admin} />}
        </div>
      ) : (
        <section className="grid gap-3" aria-label={t('supportTickets.list')}>
          <label className="grid w-44 gap-1 text-sm">
            {t('supportTickets.filter')}
            <select className={fieldClass} value={status} onChange={(event) => {
              const value = event.target.value
              setStatus(value === 'open' || value === 'closed' ? value : '')
            }}>
              <option value="">{t('supportTickets.all')}</option>
              <option value="open">{t('supportTickets.status.open')}</option>
              <option value="closed">{t('supportTickets.status.closed')}</option>
            </select>
          </label>
          {query.isPending ? <Skeleton className="h-24 rounded-lg" /> : query.isError && !items.length ? (
            <TicketError retry={() => void query.refetch()} />
          ) : items.length ? (
            <ul className="divide-y divide-[var(--hairline)] rounded-lg border border-[var(--hairline)]">
              {items.map((ticket) => (
                <li key={ticket.id}>
                  <button type="button" className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-start hover:bg-surface-2 focus-visible:bg-surface-2" onClick={() => showTicket(ticket.id)}>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium">{ticket.subject}</p>
                      <TicketMetadata ticket={ticket} admin={admin} />
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">{formatDate(ticket.updated_at, i18n.language)}</span>
                      <TicketStatusChip status={ticket.status} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="py-8 text-center text-sm text-muted-foreground">{t('supportTickets.empty')}</p>}
          {query.isFetchNextPageError && <TicketError />}
          {query.hasNextPage && <Button className="w-fit" size="sm" variant="flat" isLoading={query.isFetchingNextPage} onPress={() => void query.fetchNextPage()}>{t('supportTickets.more')}</Button>}
        </section>
      )}
    </div>
  )
}

function TicketMetadata({ ticket, admin }: { ticket: Ticket; admin: boolean }) {
  const { t } = useTranslation()
  return (
    <p className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 break-words text-xs text-muted-foreground">
      <span>#{ticket.id}</span>
      <span>{t(`supportTickets.kind.${ticket.kind}`)}</span>
      {admin && <span>{t('supportTickets.userId', { id: ticket.user_id })}</span>}
      {ticket.target && <span className="min-w-0 break-all">{ticket.target.label}</span>}
    </p>
  )
}

function CreateTicket({ params, onCreated }: { params: URLSearchParams; onCreated: (id: number) => void }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [kind, setKind] = useState<TicketKind>(params.get('new') === 'report' ? 'report' : 'support')
  const [targetKind, setTargetKind] = useState<TicketTarget['kind'] | ''>(
    params.has('service_id') ? 'merchant_service' : params.has('model') ? 'model' : '',
  )
  const [poolId, setPoolId] = useState(positiveId(params.get('pool_id')))
  const [serviceId, setServiceId] = useState(positiveId(params.get('service_id')))
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [model, setModel] = useState(params.get('model') ?? '')
  const modelName = model.trim()
  const target: TicketTarget | undefined = targetKind === 'merchant_service' && poolId && serviceId
    ? { kind: 'merchant_service', pool_id: poolId, service_id: serviceId, ...(modelName ? { model: modelName } : {}) }
    : modelName && targetKind === 'model' ? { kind: 'model', model: modelName } : undefined
  const invalidTarget = (kind === 'report' || Boolean(targetKind)) && !target
  const mutation = useMutation({
    mutationFn: () => ticketApi(false).create({ kind, subject: subject.trim(), message: message.trim(), target }),
    onSuccess: (detail) => {
      void client.invalidateQueries({ queryKey: ['support-tickets', false] })
      onCreated(detail.ticket.id)
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!invalidTarget && subject.trim() && message.trim() && !mutation.isPending) mutation.mutate()
  }

  return (
    <form className={`${panelClass} grid max-w-2xl gap-4`} onSubmit={submit}>
      <h2 className="text-base font-semibold">{t(kind === 'report' ? 'supportTickets.newReport' : 'supportTickets.create')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          {t('supportTickets.type')}
          <select className={fieldClass} value={kind} onChange={(event) => setKind(event.target.value === 'report' ? 'report' : 'support')}>
            <option value="support">{t('supportTickets.kind.support')}</option>
            <option value="report">{t('supportTickets.kind.report')}</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          {t('supportTickets.target')}
          <select className={fieldClass} value={targetKind} onChange={(event) => {
            setTargetKind(event.target.value as TicketTarget['kind'] | '')
            setModel('')
          }}>
            <option value="">{t('supportTickets.noTarget')}</option>
            <option value="model">{t('supportTickets.platformModel')}</option>
            <option value="merchant_service">{t('supportTickets.merchantService')}</option>
          </select>
        </label>
      </div>
      {targetKind === 'merchant_service' && (
        <MerchantTicketTarget
          poolId={poolId} serviceId={serviceId} model={model}
          onPoolChange={(id) => { setPoolId(id); setServiceId(undefined); setModel('') }}
          onServiceChange={(id) => { setServiceId(id); setModel('') }}
          onModelChange={setModel}
        />
      )}
      {targetKind === 'model' && <Input label={t('supportTickets.modelName')} maxLength={256} isRequired value={model} onValueChange={setModel} />}
      <Input label={t('supportTickets.subject')} maxLength={160} isRequired value={subject} onValueChange={setSubject} />
      <Textarea label={t('supportTickets.message')} maxLength={8000} isRequired minRows={5} value={message} onValueChange={setMessage} />
      {mutation.isError && <TicketError error={mutation.error} />}
      <Button className="w-fit" type="submit" color="primary" isLoading={mutation.isPending} isDisabled={invalidTarget || !subject.trim() || !message.trim()}>
        <Send className="size-4" aria-hidden="true" />{t('supportTickets.submit')}
      </Button>
    </form>
  )
}

function MerchantTicketTarget({ poolId, serviceId, model, onPoolChange, onServiceChange, onModelChange }: {
  poolId?: number
  serviceId?: number
  model: string
  onPoolChange: (id?: number) => void
  onServiceChange: (id?: number) => void
  onModelChange: (name: string) => void
}) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const pools = useMerchantPools(false, page)
  const catalog = useMerchantRouteCatalog(poolId)
  const detail = useMerchantCatalogDetail(poolId, serviceId)
  const publicDetail = usePublicMerchantService(detail.isError ? poolId : undefined, serviceId)
  const services = catalog.data?.pages.flatMap((entry) => entry.items) ?? []
  const service = detail.data ?? publicDetail.data ?? services.find((entry) => entry.id === serviceId)
  const poolItems = pools.data?.items ?? []
  const poolHasNext = pools.data && pools.data.page * pools.data.page_size < pools.data.total

  return (
    <div className="grid gap-3">
      <label className="grid gap-1 text-sm">
        {t('supportTickets.pool')}
        <select className={fieldClass} value={poolId ?? ''} onChange={(event) => onPoolChange(positiveId(event.target.value))}>
          <option value="">{t('supportTickets.choosePool')}</option>
          {poolId && !poolItems.some((pool) => pool.id === poolId) && <option value={poolId}>#{poolId}</option>}
          {poolItems.map((pool) => <option key={pool.id} value={pool.id}>{pool.name}</option>)}
        </select>
      </label>
      {(page > 1 || poolHasNext) && <div className="flex gap-2">
        <Button type="button" size="sm" variant="flat" isDisabled={page === 1} onPress={() => setPage(page - 1)}>{t('supportTickets.previousPools')}</Button>
        <Button type="button" size="sm" variant="flat" isDisabled={!poolHasNext} onPress={() => setPage(page + 1)}>{t('supportTickets.nextPools')}</Button>
      </div>}
      {pools.isError && <TicketError retry={() => void pools.refetch()} />}
      {poolId && <label className="grid gap-1 text-sm">
        {t('supportTickets.merchantService')}
        <select className={fieldClass} value={serviceId ?? ''} onChange={(event) => onServiceChange(positiveId(event.target.value))}>
          <option value="">{t('supportTickets.chooseService')}</option>
          {serviceId && !services.some((entry) => entry.id === serviceId) && (
            <option value={serviceId}>{service ? `${service.merchant_name} / ${service.name}` : `#${serviceId}`}</option>
          )}
          {services.map((entry) => <option key={entry.id} value={entry.id}>{entry.merchant_name} / {entry.name}</option>)}
        </select>
      </label>}
      {catalog.hasNextPage && <Button className="w-fit" type="button" size="sm" variant="flat" isLoading={catalog.isFetchingNextPage} onPress={() => void catalog.fetchNextPage()}>{t('supportTickets.moreServices')}</Button>}
      {catalog.isError && !service && <TicketError retry={() => void catalog.refetch()} />}
      {serviceId && <label className="grid gap-1 text-sm">
        {t('supportTickets.serviceModel')}
        <select className={fieldClass} value={model} onChange={(event) => onModelChange(event.target.value)}>
          <option value="">{t('supportTickets.noModel')}</option>
          {model && !service?.models.some((item) => item.model === model) && <option value={model}>{model}</option>}
          {service?.models.map((item) => <option key={item.model} value={item.model}>{item.model}</option>)}
        </select>
      </label>}
    </div>
  )
}

function TicketConversation({ id, admin }: { id: number; admin: boolean }) {
  const { t, i18n } = useTranslation()
  const client = useQueryClient()
  const [message, setMessage] = useState('')
  const api = ticketApi(admin)
  const queryKey = ['support-ticket', admin, id]
  const query = useInfiniteQuery({
    queryKey,
    gcTime: 0,
    initialPageParam: noId,
    queryFn: ({ pageParam, signal }) => api.detail(id, pageParam, signal),
    getNextPageParam: (page) => page.next_after_id ?? undefined,
  })
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey }),
      client.invalidateQueries({ queryKey: ['support-tickets', admin] }),
    ])
  }
  const reply = useMutation({
    mutationFn: () => api.reply(id, message.trim()),
    onSuccess: async () => {
      setMessage('')
      await refresh()
    },
  })
  const update = useMutation({
    mutationFn: (status: TicketStatus) => api.setStatus(id, status),
    onSuccess: refresh,
  })
  const ticket = query.data?.pages[0]?.ticket
  if (query.isPending) return <Skeleton className="h-40 rounded-lg" />
  if (!ticket) return <TicketError error={query.error} retry={() => void query.refetch()} />
  const pending = reply.isPending || update.isPending

  return (
    <section className={`${panelClass} grid gap-4`}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hairline)] pb-3">
        <div className="min-w-0">
          <h2 className="break-words text-base font-semibold">{ticket.subject}</h2>
          <TicketMetadata ticket={ticket} admin={admin} />
        </div>
        <div className="flex items-center gap-2">
          <TicketStatusChip status={ticket.status} />
          <Button size="sm" variant="flat" isDisabled={pending} onPress={() => update.mutate(ticket.status === 'open' ? 'closed' : 'open')}>
            {t(ticket.status === 'open' ? 'supportTickets.close' : 'supportTickets.reopen')}
          </Button>
        </div>
      </header>
      <ol className="divide-y divide-[var(--hairline)]">
        {query.data?.pages.flatMap((page) => page.messages).map((entry) => (
          <li key={entry.id} className="py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{t(entry.author_role === 'admin' ? 'supportTickets.adminAuthor' : 'supportTickets.userAuthor')}</span>
              <span>{formatDate(entry.created_at, i18n.language)}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{entry.message}</p>
          </li>
        ))}
      </ol>
      {query.isFetchNextPageError && <TicketError />}
      {query.hasNextPage && <Button className="w-fit" size="sm" variant="flat" isLoading={query.isFetchingNextPage} onPress={() => void query.fetchNextPage()}>{t('supportTickets.moreMessages')}</Button>}
      {(update.isError || reply.isError) && <TicketError error={update.error ?? reply.error} />}
      {ticket.status === 'open' && (
        <form className="grid gap-3 border-t border-[var(--hairline)] pt-4" onSubmit={(event) => {
          event.preventDefault()
          if (message.trim() && !pending) reply.mutate()
        }}>
          <Textarea label={t('supportTickets.reply')} maxLength={8000} isRequired value={message} onValueChange={setMessage} />
          <Button className="w-fit" type="submit" color="primary" isLoading={reply.isPending} isDisabled={!message.trim() || pending}>
            <Send className="size-4" aria-hidden="true" />{t('supportTickets.sendReply')}
          </Button>
        </form>
      )}
    </section>
  )
}

function TicketError({ retry, error }: { retry?: () => void; error?: unknown }) {
  const { t } = useTranslation()
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
  const label = code === 'invalid_ticket_target' ? 'supportTickets.invalidTarget'
    : code === 'ticket_not_found' ? 'supportTickets.notFound'
    : code === 'ticket_conflict' ? 'supportTickets.conflict'
    : 'supportTickets.error'
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-danger">
      <span>{t(label)}</span>
      {retry && <Button size="sm" variant="flat" onPress={retry}>{t('supportTickets.retry')}</Button>}
    </div>
  )
}
