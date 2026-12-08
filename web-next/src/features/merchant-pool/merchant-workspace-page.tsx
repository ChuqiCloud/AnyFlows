import { useState } from 'react'
import { Input, Textarea } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import { useMerchantAction, useMerchantAvailablePools, useMerchantProfile, useMerchantServices } from './merchant-pool-api'
import type { MerchantOwnedService } from './merchant-pool-model'
import { MerchantOwnedServicesTable } from './merchant-management-tables'
import { MerchantServiceLifecycle } from './merchant-service-lifecycle'
import { MerchantKeyRotation } from './merchant-key-rotation'
import { MerchantServiceEditor } from './merchant-service-editor'
import { MerchantStatisticsPanel } from './merchant-statistics-panel'
import { MerchantFinancePanel } from './merchant-finance-panel'
import { MerchantServicePluginReview } from './merchant-service-plugin-review'
import { MerchantDeleteDialog, type MerchantDeleteTarget } from './merchant-admin-delete'
import { merchantDescriptionError, merchantTextError } from './merchant-form-validation'
import { PoolButton as Button, PoolEmpty, PoolError, PoolField, PoolHeader, PoolLoading, PoolNavigation, PoolPager, PoolStatus } from './merchant-pool-ui'

export function MerchantWorkspacePage() {
  const { t } = useTranslation()
  const profile = useMerchantProfile()
  const pools = useMerchantAvailablePools(Boolean(profile.data))
  const [page, setPage] = useState(0)
  const services = useMerchantServices(false, page + 1, '', profile.data?.status === 'approved')
  const [panel, setPanel] = useState<'services' | 'statistics' | 'finance'>('services')
  const [editor, setEditor] = useState<MerchantOwnedService | 'create'>()
  const [lifecycle, setLifecycle] = useState<MerchantOwnedService>()
  const [pluginReviewService, setPluginReviewService] = useState<MerchantOwnedService>()
  const [rotatingKey, setRotatingKey] = useState<number>()
  const [deleting, setDeleting] = useState<MerchantDeleteTarget>()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [applicationErrors, setApplicationErrors] = useState<{ name?: string; description?: string }>({})
  const action = useMerchantAction()
  const editName = (value: string) => { setName(value); setApplicationErrors({}); action.reset() }
  const editDescription = (value: string) => { setDescription(value); setApplicationErrors({}); action.reset() }
  const apply = async () => {
    const nameError = merchantTextError(name, 128), descriptionError = merchantDescriptionError(description, 2048)
    const errors = { name: nameError ? t(`merchantPool.validation.${nameError}`, { max: 128 }) : undefined, description: descriptionError ? t(`merchantPool.validation.${descriptionError}`, { max: 2048 }) : undefined }
    setApplicationErrors(errors)
    action.reset()
    if (nameError || descriptionError) return
    try { await action.mutateAsync({ url: '/api/merchant/apply', body: { name: name.trim(), description: description.trim() } }) } catch { /* Keep application text for retry. */ }
  }
  const serviceAction = async (service: MerchantOwnedService, submit: boolean) => { try { await action.mutateAsync({ url: `/api/merchant/services/${service.id}/${submit ? 'submit' : 'pause'}`, body: submit ? {} : { paused: service.status !== 'paused' } }) } catch { /* Preserve the service state until the server confirms a transition. */ } }
  const setServiceListing = async (service: MerchantOwnedService) => { try { await action.mutateAsync({ url: `/api/merchant/services/${service.id}/listing`, method: 'put', body: { listed: !service.listed } }) } catch { /* Keep the current listing state until the server confirms the change. */ } }
  return <div className="flex min-w-0 flex-col gap-3"><PoolHeader title={t('merchantPool.workspace')} description={t('merchantPool.workspaceSubtitle')} refreshing={profile.isFetching || services.isFetching || pools.isFetching} onRefresh={() => { void profile.refetch(); if (profile.data) void pools.refetch(); if (profile.data?.status === 'approved') void services.refetch() }} /><PoolNavigation /><details className="text-xs leading-5 text-muted-foreground"><summary className="w-fit cursor-pointer">{t('merchantPool.meteringRules')}</summary><p className="mt-1">{t('merchantPool.meteringHint')}</p></details>{profile.isPending ? <PoolLoading /> : profile.isError ? <PoolError onRetry={() => void profile.refetch()} /> : <>{profile.data ? <section className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] py-2"><div><h3 className="text-sm font-semibold">{profile.data.name}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{profile.data.description}</p>{/* 审核原因只在被退回或停用时提示：已通过后保留历史原因会长期占据页首。 */}{profile.data.review_reason && ['rejected', 'suspended'].includes(profile.data.status) ? <p className="mt-2 text-xs text-warning">{t('merchantPool.reviewReason')}: {profile.data.review_reason}</p> : null}</div><PoolStatus status={profile.data.status} /></section> : null}{!profile.data || profile.data.status === 'rejected' ? <section className="grid gap-3 rounded-xl border border-[var(--hairline)] p-4"><h3 className="text-sm font-semibold">{t('merchantPool.apply')}</h3><PoolField label={t('merchantPool.merchantName')}><Input size="sm" aria-label={t('merchantPool.merchantName')} value={name} onValueChange={editName} isRequired isInvalid={Boolean(applicationErrors.name)} errorMessage={applicationErrors.name} isDisabled={action.isPending} /></PoolField><PoolField label={t('merchantPool.description')} hint={t('merchantPool.validation.multilineHint')}><Textarea size="sm" aria-label={t('merchantPool.description')} value={description} onValueChange={editDescription} isInvalid={Boolean(applicationErrors.description)} errorMessage={applicationErrors.description} isDisabled={action.isPending} /></PoolField><p className="text-xs leading-5 text-muted-foreground">{t('merchantPool.applicationHint')}</p><Button className="justify-self-end" color="primary" size="sm" isDisabled={action.isPending} isLoading={action.isPending} onPress={() => void apply()}>{t('merchantPool.submitApplication')}</Button></section> : profile.data.status !== 'approved' ? <><PoolEmpty>{t('merchantPool.awaitApproval')}</PoolEmpty>{profile.data.status === 'suspended' ? <MerchantFinancePanel /> : null}</> : <><div role="group" aria-label={t('merchantPool.workspace')} className="flex gap-2"><Button size="sm" variant={panel === 'services' ? 'flat' : 'light'} onPress={() => setPanel('services')}>{t('merchantPool.myServices')}</Button><Button size="sm" variant={panel === 'statistics' ? 'flat' : 'light'} onPress={() => setPanel('statistics')}>{t('merchantPool.ownStatistics')}</Button><Button size="sm" variant={panel === 'finance' ? 'flat' : 'light'} onPress={() => setPanel('finance')}>{t('merchantPool.finance')}</Button></div>{panel === 'finance' ? <MerchantFinancePanel /> : panel === 'statistics' ? <MerchantStatisticsPanel /> : <><div className="flex justify-end"><Button size="sm" color="primary" isDisabled={!pools.data?.items.length || action.isPending} onPress={() => setEditor('create')}>{t('merchantPool.createService')}</Button></div>{pools.isError ? <PoolError onRetry={() => void pools.refetch()} /> : null}{pools.isSuccess && pools.data.items.length === 0 ? <PoolEmpty>{t('merchantPool.noSupplyPool')}</PoolEmpty> : null}{services.isPending ? <PoolLoading /> : services.isError ? <PoolError onRetry={() => void services.refetch()} /> : services.data.items.length === 0 ? <PoolEmpty>{t('merchantPool.servicesEmpty')}</PoolEmpty> : <MerchantOwnedServicesTable services={services.data.items} pools={pools.data?.items ?? []} pending={action.isPending} onEdit={setEditor} onSubmit={(service) => void serviceAction(service, true)} onPause={(service) => void serviceAction(service, false)} onRotate={setRotatingKey} onLifecycle={setLifecycle} onPluginReview={setPluginReviewService} onListing={(service) => void setServiceListing(service)} onDelete={(service) => setDeleting({ kind: 'service', item: service })} />}{services.data ? <PoolPager page={page} hasMore={(page + 1) * services.data.page_size < services.data.total} loading={services.isFetching} onChange={setPage} /> : null}</>}{lifecycle ? <MerchantServiceLifecycle key={lifecycle.id} service={lifecycle} onClose={() => setLifecycle(undefined)} /> : null}{rotatingKey !== undefined ? <MerchantKeyRotation serviceId={rotatingKey} onClose={() => setRotatingKey(undefined)} /> : null}{editor !== undefined && pools.data ? <MerchantServiceEditor key={editor === 'create' ? 'new' : editor.id} service={editor === 'create' ? undefined : editor} pools={pools.data.items} onClose={() => setEditor(undefined)} /> : null}{pluginReviewService ? <MerchantServicePluginReview key={pluginReviewService.id} serviceId={pluginReviewService.id} serviceName={pluginReviewService.name} onClose={() => setPluginReviewService(undefined)} /> : null}</>}{deleting ? <MerchantDeleteDialog key={`${deleting.kind}-${deleting.item.id}`} target={deleting} onClose={() => setDeleting(undefined)} /> : null}{action.isError ? <PoolError message={t('merchantPool.saveError')} /> : null}</>}</div>
}
