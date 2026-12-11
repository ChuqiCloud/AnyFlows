import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowUpRight, Store } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import { useModelProviderOptions } from '@/components/brand/provider-catalog-api'
import { PublicSiteHeader } from '@/components/layout/public-site-header'
import { SiteFooter } from '@/components/layout/site-footer'
import { AnnouncementStrip } from '@/features/announcements/announcement-strip'
import { usePublicSiteSettings } from '@/features/site-settings/site-settings-api'
import { getManagementSessionToken } from '@/lib/api/session-token'
import { resolveLoginPath } from '@/shared/auth/kernel'
import { TicketReportLink } from '@/features/support-tickets/ticket-report-link'
import { MerchantPriceBreakdown } from './merchant-catalog-card'
import { MerchantModelOffersTable } from './merchant-secondary-tables'
import { MerchantModelProviderBadge, MerchantModelProviderFilter, parseMerchantProviders, serializeMerchantProviders } from './merchant-model-provider'
import { merchantProtocolLabel, merchantProtocols, positiveInteger } from './merchant-pool-model'
import { PoolEmpty, PoolError, PoolField, PoolLoading, PoolPager, PoolSelect } from './merchant-pool-ui'
import { usePublicMerchantCatalog, usePublicMerchantPools, usePublicMerchantProviders, usePublicMerchantService } from './public-merchant-pool-api'

const marketPath = '/merchant-pool'
const filterControl = 'min-h-8 w-full rounded-lg border border-[var(--hairline)] bg-background px-2.5 text-xs'
const actionStyle = 'inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90'

export function PublicMerchantPoolPage() {
  const { t } = useTranslation()
  const { pool, service } = useParams()
  const { data: site } = usePublicSiteSettings()
  const siteName = site?.site_name ?? t('brand.name')

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PublicSiteHeader siteName={siteName} logoUrl={site?.brand.logo_url} navigation={site?.navigation} />
      <div className="pt-14"><AnnouncementStrip /></div>
      <main className="mx-auto w-full max-w-[1280px] px-4 pt-5 pb-8 md:px-6">
        {service ? <PublicServiceDetail poolId={positiveInteger(pool ?? '')} serviceId={positiveInteger(service)} /> : <PublicMarket />}
      </main>
      <SiteFooter siteName={siteName} logoUrl={site?.brand.logo_url} navigation={site?.navigation} />
    </div>
  )
}

function PublicMarket() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const page = publicPage(params.get('page'))
  const poolPage = publicPage(params.get('poolPage'))
  const pools = usePublicMerchantPools(poolPage)
  const poolId = positiveInteger(params.get('pool') ?? '') ?? pools.data?.items[0]?.id
  const model = params.get('model') ?? ''
  const protocol = params.get('protocol') ?? ''
  const providers = parseMerchantProviders(params.get('provider'))
  const provider = serializeMerchantProviders(providers)
  const facets = usePublicMerchantProviders(poolId)
  const catalog = usePublicMerchantCatalog(poolId, {
    page,
    model: model.trim() || undefined,
    provider: provider || undefined,
    protocol: merchantProtocols.some(({ value }) => value === protocol) ? protocol : undefined,
  })
  const { options } = useModelProviderOptions()
  const activePool = pools.data?.items.find(({ id }) => id === poolId)
  const detailQuery = params.toString() ? `?${params}` : ''

  function updateFilters(patch: Record<string, string>) {
    const next = new URLSearchParams(params)
    if (!('page' in patch)) next.delete('page')
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }

  return (
    <div className="grid min-w-0 gap-5">
      <header className="flex items-center gap-2.5 border-b border-[var(--hairline)] pb-4">
        <Store className="size-5 text-primary" aria-hidden="true" />
        <h1 className="text-xl font-semibold">{t('nav.sharedPool')}</h1>
      </header>
      <div className="grid min-w-0 gap-3 sm:grid-cols-3">
        <PoolField label={t('merchantPool.pool')}>
          <PoolSelect label={t('merchantPool.pool')} value={String(activePool?.id ?? '')}
            disabled={!pools.data?.items.length} options={(pools.data?.items ?? []).map(({ id, name }) => ({ value: String(id), label: name }))}
            emptyLabel={activePool?.name ?? t('merchantPool.pool')} allowEmpty={!activePool}
            onChange={(pool) => updateFilters({ pool, provider: '' })} />
        </PoolField>
        <form onSubmit={(event) => {
            event.preventDefault()
            const value = new FormData(event.currentTarget).get('model')
            if (typeof value === 'string') updateFilters({ model: value.trim() })
          }} className="flex min-w-0 items-end gap-1.5">
          <div className="min-w-0 flex-1">
            <PoolField label={t('merchantPool.model')}>
              <input key={model} name="model" type="search" defaultValue={model} maxLength={255} className={filterControl} placeholder={t('merchantPool.modelPlaceholder')} />
            </PoolField>
          </div>
          <button type="submit" className={`${filterControl} !w-auto shrink-0`}>{t('merchantPool.searchModel')}</button>
        </form>
        <PoolField label={t('merchantPool.protocol')}>
          <PoolSelect label={t('merchantPool.protocol')} value={protocol} options={[...merchantProtocols]}
            onChange={(protocol) => updateFilters({ protocol })} />
        </PoolField>
      </div>
      {pools.data && (poolPage > 1 || pools.data.total > pools.data.page_size) ? <PoolPager page={poolPage - 1} hasMore={poolPage * pools.data.page_size < pools.data.total}
        loading={pools.isFetching} onChange={(page) => updateFilters({ poolPage: String(page + 1), pool: '', provider: '' })} /> : null}
      {activePool?.description ? <p className="break-words text-sm text-muted-foreground">{activePool.description}</p> : null}
      {poolId !== undefined && <MerchantModelProviderFilter providers={facets.data?.providers ?? []} selected={providers}
        loading={facets.isPending} error={facets.isError} onChange={(values) => updateFilters({ provider: serializeMerchantProviders(values) })}
        onRetry={() => void facets.refetch()} />}
      {pools.isPending ? <PoolLoading /> : pools.isError ? <PoolError onRetry={() => void pools.refetch()} />
        : poolId === undefined ? <PoolEmpty>{t('merchantPool.noPublicPool')}</PoolEmpty>
        : catalog.isPending ? <PoolLoading /> : catalog.isError ? <PoolError onRetry={() => void catalog.refetch()} />
        : catalog.data.items.length === 0 ? <PoolEmpty /> : (
          <section aria-label={t('merchantPool.market.results')} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.data.items.map((service) => (
              <article key={service.id} className="flex min-w-0 flex-col items-start gap-2 rounded-lg border border-[var(--hairline)] bg-surface-1 p-4">
                <p className="break-all text-xs text-muted-foreground">{service.merchant_name} · {merchantProtocolLabel(service.protocol)}</p>
                <h2 className="break-all text-base font-semibold">
                  <Link className="hover:text-primary" to={`${marketPath}/${service.pool_id}/services/${service.id}${detailQuery}`}>{service.name}</Link>
                </h2>
                {service.description && <p className="line-clamp-2 break-words text-xs text-muted-foreground">{service.description}</p>}
                <div className="flex max-w-full flex-wrap gap-1">
                  {[...new Set(service.models.map(({ provider }) => provider))].map((provider) => (
                    <MerchantModelProviderBadge key={JSON.stringify(provider)} options={options} provider={provider} />
                  ))}
                </div>
                {service.models.length === 1 ? <>
                  <span className="break-all font-mono text-xs">{service.models[0].model}</span>
                  {service.models[0].prices && <MerchantPriceBreakdown prices={service.models[0].prices} compact />}
                </> : <span className="text-xs text-muted-foreground">{t('merchantPool.modelCount', { count: service.models.length })}</span>}
                <Link to={`${marketPath}/${service.pool_id}/services/${service.id}${detailQuery}`} className="mt-auto inline-flex items-center gap-1 pt-2 text-xs text-primary hover:underline">
                  {t('merchantPool.details')}<ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </section>
        )}
      {catalog.data && (page > 1 || catalog.data.total > catalog.data.page_size) && (
        <PoolPager page={page - 1} hasMore={page * catalog.data.page_size < catalog.data.total}
          loading={catalog.isFetching} onChange={(page) => updateFilters({ page: String(page + 1) })} />
      )}
    </div>
  )
}

function PublicServiceDetail({ poolId, serviceId }: { poolId?: number; serviceId?: number }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const detail = usePublicMerchantService(poolId, serviceId)
  const service = detail.data
  const consolePath = service && `/console/merchant-pool/merchants/${service.merchant_id}?pool=${service.pool_id}&service=${service.id}`
  const actionPath = consolePath && (getManagementSessionToken() ? consolePath : resolveLoginPath(consolePath))
  const back = new URLSearchParams(params)
  if (poolId !== undefined) back.set('pool', String(poolId))

  return (
    <div className="grid min-w-0 gap-4">
      <Link to={`${marketPath}?${back}`} className="inline-flex w-fit items-center gap-1.5 text-sm text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />{t('nav.sharedPool')}
      </Link>
      {!poolId || !serviceId ? <PoolEmpty>{t('merchantPool.invalidDetail')}</PoolEmpty>
        : detail.isPending ? <PoolLoading />
        : detail.isError ? <PoolError onRetry={() => void detail.refetch()} />
        : service && <>
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hairline)] pb-4">
            <div className="min-w-0">
              <p className="break-all text-sm text-muted-foreground">{service.merchant_name} · {merchantProtocolLabel(service.protocol)}</p>
              <h1 className="mt-1 break-all text-xl font-semibold">{service.name}</h1>
              {service.description && <p className="mt-2 break-words text-sm text-muted-foreground">{service.description}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <TicketReportLink target={{ kind: 'merchant_service', pool_id: service.pool_id, service_id: service.id }} />
              {actionPath && <Link className={actionStyle} to={actionPath}>
                {t('merchantPool.openInConsole')}<ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>}
            </div>
          </header>
          <p className="text-xs text-muted-foreground">{t('merchantPool.quoteUnit')}</p>
          <MerchantModelOffersTable models={service.models} reportTarget={{ pool_id: service.pool_id, service_id: service.id }} />
        </>}
    </div>
  )
}

function publicPage(value: string | null) {
  return Math.min(positiveInteger(value ?? '') ?? 1, 1_000_000)
}
