import { Chip, Drawer, DrawerBody, DrawerContent, DrawerHeader } from '@heroui/react'
import { Brain, Coins, Gauge, Route, UserRound, Zap } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'
import { MerchantAttemptPath } from '@/features/merchant-pool/merchant-attempt-path'
import { DetailSection, type DetailItem } from './usage-log-detail-section'
import { formatUsageDateLong, formatUsageLatency, formatUsageNumber, formatUsageRatio, usageLatencyTone, type UsageLatencyKind } from './usage-log-format'
import { isAdminUsageLog, type UsageLogRow, usageLogCacheTokens, usageLogTotalTokens } from './usage-log-model'

type UsageLogDetailsSheetProps = {
  log?: UsageLogRow
  admin: boolean
  showPrincipal?: boolean
  formatQuota: (value: number) => string
  onOpenChange: (open: boolean) => void
  onTraceOpen: (requestId: string) => void
  onUserSelect?: (userId: number) => void
}

/** 详情抽屉集中展示核账事实，主表只保留高频比较字段。 */
export function UsageLogDetailsSheet({ log, admin, showPrincipal = admin, formatQuota, onOpenChange, onTraceOpen, onUserSelect }: UsageLogDetailsSheetProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const number = (value: number) => formatUsageNumber(value, locale)
  const latency = (value: number | null) => formatUsageLatency(value, locale)
  const rates = log?.applied_ratios
  const ratioItems: DetailItem[] = []
  if (rates?.source === 'merchant') {
    ratioItems.push({ label: t('usageLogs.detailFields.merchantSalesRatio'), value: formatUsageRatio(rates.sales_micros) })
  } else if (rates?.source === 'platform') {
    const { group_micros, group_model_micros, peak_micros } = rates
    ratioItems.push({ label: t('usageLogs.detailFields.groupRatio'), value: formatUsageRatio(group_micros) })
    if (group_model_micros !== '1000000' || peak_micros !== '1000000') {
      ratioItems.push(
        { label: t('usageLogs.detailFields.groupModelRatio'), value: formatUsageRatio(group_model_micros) },
        { label: t('usageLogs.detailFields.peakRatio'), value: formatUsageRatio(peak_micros) },
        { label: t('usageLogs.detailFields.effectiveRatio'), value: formatUsageRatio(group_micros, group_model_micros, peak_micros) },
      )
    }
  } else if (log && log.billing_mode !== 'free') {
    ratioItems.push({ label: t('usageLogs.detailFields.effectiveRatio'), value: t('usageLogs.values.notRecorded') })
  }
  const latencyClass = (value: number | null, kind: UsageLatencyKind) => {
    const tone = usageLatencyTone(value, kind)
    return tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : tone === 'destructive' ? 'text-destructive' : 'text-muted-foreground'
  }

  return (
    <Drawer
      aria-describedby="usage-log-detail-description"
      backdrop="blur"
      classNames={{ base: 'w-full max-h-none sm:max-w-xl' }}
      isOpen={log !== undefined}
      placement="right"
      scrollBehavior="inside"
      onOpenChange={onOpenChange}
    >
      <DrawerContent>
        {() => (
          <>
            {log ? (
              <>
                <DrawerHeader className="flex flex-col gap-0.5 border-b border-[var(--hairline)] p-4 pr-12">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip className="bg-success/10 text-success" size="sm" variant="flat">
                      <span className="mr-1.5 size-1.5 rounded-full bg-success" aria-hidden="true" />
                      {t('usageLogs.status.settled')}
                    </Chip>
                    <Chip className="bg-info/10 text-info" size="sm" variant="flat">
                      {log.protocol ? t(`usageLogs.protocol.${log.protocol}`) : t('usageLogs.values.legacy')}
                    </Chip>
                    {log.operation ? <Chip size="sm" variant="flat">{t(`usageLogs.operation.${log.operation}`)}</Chip> : null}
                  </div>
                  <h2 className="mt-2 text-lg font-semibold break-words">{log.model ?? t('usageLogs.values.legacyModel')}</h2>
                  <p className="text-sm text-muted-foreground" id="usage-log-detail-description">
                    {formatUsageDateLong(log.created_at, locale)}
                  </p>
                </DrawerHeader>

                <DrawerBody className="min-h-0 flex-1 gap-0 overflow-hidden p-0">
                  <div className="min-h-0 flex-1 overflow-y-auto px-5">
              {log.request_id ? <MerchantAttemptPath requestId={log.request_id} /> : null}
              <DetailSection
                title={t('usageLogs.detailSections.request')}
                icon={Route}
                items={[
                  {
                    label: t('usageLogs.details.request'),
                    value: log.request_id ?? `#${log.id}`,
                    mono: true,
                    wide: true,
                    copyable: Boolean(log.request_id),
                    action: admin && log.request_id ? () => onTraceOpen(log.request_id as string) : undefined,
                  },
                  { label: t('usageLogs.detailFields.responseMode'), value: log.is_stream === null ? t('usageLogs.values.legacy') : t(log.is_stream ? 'usageLogs.values.stream' : 'usageLogs.values.sync') },
                  { label: t('usageLogs.detailFields.protocol'), value: log.protocol ? t(`usageLogs.protocol.${log.protocol}`) : t('usageLogs.values.legacy') },
                  { label: t('usageLogs.detailFields.operation'), value: log.operation ? t(`usageLogs.operation.${log.operation}`) : t('usageLogs.values.notSpecified') },
                ]}
              />

              <DetailSection
                title={t('usageLogs.detailSections.performance')}
                icon={Gauge}
                items={[
                  { label: t('usageLogs.values.firstToken'), value: latency(log.first_token_ms), valueClassName: cn('font-semibold', latencyClass(log.first_token_ms, 'first-token')) },
                  { label: t('usageLogs.values.duration'), value: latency(log.duration_ms), valueClassName: cn('font-semibold', latencyClass(log.duration_ms, 'duration')) },
                ]}
              />

              <DetailSection
                title={t('usageLogs.detailSections.tokens')}
                icon={Zap}
                items={[
                  { label: t('usageLogs.detailFields.totalTokens'), value: number(usageLogTotalTokens(log)) },
                  { label: t('usageLogs.values.inputLabel'), value: number(log.input_tokens) },
                  { label: t('usageLogs.values.outputLabel'), value: number(log.output_tokens) },
                  { label: t('usageLogs.detailFields.cacheRead'), value: number(log.cache_read) },
                  { label: t('usageLogs.detailFields.cacheCreate5m'), value: number(log.cache_creation_5m) },
                  { label: t('usageLogs.detailFields.cacheCreate1h'), value: number(log.cache_creation_1h) },
                  { label: t('usageLogs.detailFields.cacheTotal'), value: number(usageLogCacheTokens(log)) },
                  { label: t('usageLogs.detailFields.reasoningTokens'), value: number(log.reasoning_tokens) },
                ]}
              />

              <DetailSection
                title={t('usageLogs.detailSections.billing')}
                icon={Coins}
                items={[
                  { label: t('usageLogs.values.quota'), value: formatQuota(log.quota) },
                  { label: t('usageLogs.detailFields.billingMode'), value: t(`usageLogs.values.billingMode.${log.billing_mode}`) },
                  ...ratioItems,
                  { label: t('usageLogs.detailFields.usageSource'), value: 'usage_source' in log ? t(`usageLogs.values.source.${log.usage_source}`) : t('usageLogs.values.notRecorded') },
                  { label: t('usageLogs.detailFields.usageSemantics'), value: 'usage_semantics' in log ? t(`usageLogs.values.semantics.${log.usage_semantics}`) : t('usageLogs.values.notRecorded') },
                ]}
              />

              <DetailSection
                title={t('usageLogs.detailSections.reasoning')}
                icon={Brain}
                items={[
                  { label: t('usageLogs.detailFields.reasoningEffort'), value: log.reasoning_effort ? t(`usageLogs.reasoning.${log.reasoning_effort}`) : t('usageLogs.values.notSpecified') },
                  { label: t('usageLogs.detailFields.reasoningBudget'), value: log.reasoning_budget_tokens === null ? t('usageLogs.values.notSpecified') : number(log.reasoning_budget_tokens) },
                ]}
              />

              {showPrincipal && isAdminUsageLog(log) ? (
                <DetailSection
                  title={t('usageLogs.detailSections.principal')}
                  icon={UserRound}
                  items={[
                    { label: t('usageLogs.detailFields.user'), value: `${log.username} (#${log.user_id})`, action: onUserSelect ? () => onUserSelect(log.user_id) : undefined },
                    { label: t('usageLogs.detailFields.token'), value: `#${log.token_id}` },
                    { label: t('usageLogs.detailFields.group'), value: `#${log.group_id}` },
                  ]}
                />
              ) : null}
                  </div>
                </DrawerBody>
              </>
            ) : null}
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}
