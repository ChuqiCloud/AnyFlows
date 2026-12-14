import { Button, Drawer, DrawerBody, DrawerContent, DrawerHeader } from '@heroui/react'
import { RefreshCw, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { capabilityError, useRefreshUpstreamUsage, useUpstreamUsage } from './key-capability-api'
import { CapabilityError, CapabilityTime } from './key-capability-fields'
import { CodexPlanBadge } from './codex-plan-badge'
import { CredentialUsageConfig } from './credential-usage-config'

export function CredentialUsageDrawer({ channelId, credentialId, onClose, onPlanChange }: { channelId: number; credentialId: number; onClose: () => void; onPlanChange: (plan: string | null) => void }) {
  const { t } = useTranslation()
  const query = useUpstreamUsage(channelId, credentialId)
  const refresh = useRefreshUpstreamUsage(channelId, credentialId)
  const snapshot = query.data
  const close = () => {
    if (snapshot?.provider === 'codex' && snapshot.status === 'available') onPlanChange(snapshot.plan_type ?? null)
    onClose()
  }
  const scope = snapshot?.scope ?? (snapshot?.windows.length ? 'window' : 'key')
  const unit = snapshot?.unit ?? snapshot?.currency ?? ''
  const forceRefresh = async () => { try { await refresh.mutateAsync() } catch { /* Cached values remain visible with their timestamp. */ } }
  return <Drawer isOpen size="2xl" onOpenChange={(open) => { if (!open) close() }}><DrawerContent className="min-w-0 bg-surface-1 text-foreground"><DrawerHeader className="flex flex-wrap items-center justify-between gap-3 pr-12"><h2 className="text-base font-semibold">{t('keyCapabilities.usageTitle', { id: credentialId })}</h2><div className="flex items-center gap-2"><Button type="button" size="sm" variant="bordered" isLoading={refresh.isPending} onPress={() => void forceRefresh()}><RefreshCw className="size-3.5" />{t('keyCapabilities.refreshUsage')}</Button><Button type="button" isIconOnly size="sm" variant="light" aria-label={t('keyCapabilities.close')} onPress={close}><X className="size-4" /></Button></div></DrawerHeader><DrawerBody className="gap-4 pb-6">
    {query.isPending ? <p role="status" className="text-xs">{t('keyCapabilities.loading')}</p> : query.isError ? <CapabilityError onRetry={() => void query.refetch()} /> : snapshot ? <section className="grid gap-3" aria-label={t('keyCapabilities.usageSnapshot')}><div className="flex flex-wrap items-center gap-2 text-xs"><strong>{t(`keyCapabilities.scope.${scope}`)}</strong>{snapshot.provider ? <span className="text-muted-foreground">{t(`keyCapabilities.providers.${snapshot.provider}`, { defaultValue: snapshot.provider })}</span> : null}{snapshot.provider === 'codex' ? <CodexPlanBadge plan={snapshot.plan_type} /> : null}{snapshot.stale ? <span className="text-warning">{t('keyCapabilities.stale')}</span> : null}</div>
      {scope === 'account' ? <p className="text-[11px] leading-5 text-muted-foreground">{t('keyCapabilities.sharedHint')}{snapshot.account_ref ? ` · ${snapshot.account_ref}` : ''}</p> : null}
      {snapshot.status !== 'available' ? <p role="status" className="text-xs text-warning">{t(snapshot.status === 'unsupported' ? 'keyCapabilities.unsupportedUsage' : 'keyCapabilities.failedUsage')}</p> : null}
      {snapshot.error_code ? <p role="status" className="text-[11px] leading-5 text-warning">{t(`keyCapabilities.usageError.${snapshot.error_code}`, { defaultValue: t('keyCapabilities.failedUsage') })}</p> : null}
      {snapshot.alert ? <p role="status" className="text-xs text-warning">{t(`keyCapabilities.alert.${snapshot.alert}`, { defaultValue: t('keyCapabilities.failedUsage') })}</p> : null}
      {snapshot.pause_until ? <p className="text-[11px] text-warning">{t('keyCapabilities.pauseUntil')}: <CapabilityTime value={snapshot.pause_until} /></p> : null}
      <dl className="divide-y divide-[var(--hairline)] text-xs">{(['remaining', 'used', 'total'] as const).map((field) => <div key={field} className="flex items-baseline justify-between gap-3 py-2"><dt className="text-muted-foreground">{t(`keyCapabilities.${field}`)}</dt><dd className="break-all text-right tabular-nums">{field === 'remaining' && snapshot.unlimited ? t('keyCapabilities.unlimited') : snapshot[field] == null ? t('keyCapabilities.unknown') : `${snapshot[field]} ${unit}`}</dd></div>)}
        {snapshot.windows.map((window, index) => <div key={`${window.window_seconds}-${index}`} className="flex flex-wrap items-baseline justify-between gap-2 py-2"><dt className="text-muted-foreground">{t('keyCapabilities.windowHours', { hours: window.window_seconds / 3600 })}</dt><dd className="tabular-nums">{window.used_percent.toFixed(1)}%{window.reset_at ? <span className="ml-2 text-[11px] text-muted-foreground">{t('keyCapabilities.resetAt')} <CapabilityTime value={window.reset_at} /></span> : null}</dd></div>)}
        {snapshot.credits_balance !== null ? <div className="flex justify-between gap-3 py-2"><dt className="text-muted-foreground">{t('keyCapabilities.credits')}</dt><dd className="tabular-nums">{snapshot.credits_balance}</dd></div> : null}
      </dl><div className="grid gap-1 text-[11px] text-muted-foreground"><span>{t('keyCapabilities.lastSuccess')}: <CapabilityTime value={snapshot.last_success_at ?? snapshot.fetched_at} /></span><span>{t('keyCapabilities.lastChecked')}: <CapabilityTime value={snapshot.last_checked_at ?? snapshot.fetched_at} /></span>{snapshot.expires_at ? <span>{t('keyCapabilities.expiresAt')}: <CapabilityTime value={snapshot.expires_at} /></span> : null}{snapshot.reset_at ? <span>{t('keyCapabilities.resetAt')}: <CapabilityTime value={snapshot.reset_at} /></span> : null}</div><p className="text-[11px] leading-5 text-muted-foreground">{t('keyCapabilities.usageHint')}</p></section> : null}
    {snapshot?.subscription?.items.length ? <section className="grid gap-2 border-t border-[var(--hairline)] pt-3" aria-label={t('keyCapabilities.upstreamSubscriptions')}><h3 className="text-xs font-semibold">{t('keyCapabilities.upstreamSubscriptions')}</h3><ul className="divide-y divide-[var(--hairline)]">{snapshot.subscription.items.map((item, index) => <li key={`${item.name}-${index}`} className="grid gap-1.5 py-2 text-xs"><strong className="break-all">{item.name || t('keyCapabilities.unknown')}</strong>{item.expires_at ? <span className="break-all text-[11px] text-muted-foreground">{t('keyCapabilities.expiresAt')}: {item.expires_at}</span> : null}{(['daily', 'monthly'] as const).map((period) => <div key={period} className="flex flex-wrap justify-between gap-2 text-[11px] text-muted-foreground"><span>{t(`keyCapabilities.${period}Subscription`)}</span><span>{t('keyCapabilities.used')}: {item[`${period}_used_usd`] ?? t('keyCapabilities.unknown')} USD · {t('keyCapabilities.total')}: {item[`${period}_limit_usd`] ?? t('keyCapabilities.unknown')} USD</span></div>)}</li>)}</ul></section> : null}
    {refresh.isError ? <CapabilityError code={capabilityError(refresh.error)} onRetry={() => void forceRefresh()} /> : null}
    <CredentialUsageConfig channelId={channelId} credentialId={credentialId} />
  </DrawerBody></DrawerContent></Drawer>
}
