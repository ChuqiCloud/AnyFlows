import { Button, Chip } from '@heroui/react'
import { BrainCircuit, ChevronDown, Gauge, Wrench } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { ModelCatalogItem, ModelCatalogPricingScope } from '@/lib/api/generated/types.gen'
import { cn } from '@/lib/utils'
import { ModelCatalogBrandWatermark } from './model-catalog-brand-watermark'
import { ModelCatalogMobileDetails } from './model-catalog-collapsible-details'
import { ModelCatalogIdentity } from './model-catalog-identity'
import { formatContextWindow, formatExactContextWindow } from './model-context-window'
import { ModelPriceValue } from './model-price-value'

type EntryProps = {
  item: ModelCatalogItem
  pricingScope: ModelCatalogPricingScope
  expanded: boolean
  onToggle: () => void
}

type SummaryProps = {
  className?: string
  item: ModelCatalogItem
}

const lifecycleStyles = {
  active: 'border-transparent bg-success/10 text-success',
  deprecated: 'border-transparent bg-warning/10 text-warning',
} as const

const runtimeStyles = {
  available: 'border-transparent bg-info/10 text-info',
  not_evaluated: 'bg-surface-2 text-muted-foreground',
} as const

/** 主行只保留一个状态徽章，其余状态与协议移入展开层，避免徽章堆叠淹没模型名。 */
function ModelPrimaryState({ item }: { item: ModelCatalogItem }) {
  const { t } = useTranslation()
  if (item.lifecycle === 'deprecated') {
    return (
      <Chip className={cn('whitespace-nowrap', lifecycleStyles.deprecated)} size="sm" variant="flat">
        {t('models.lifecycle.deprecated')}
      </Chip>
    )
  }
  return (
    <Chip
      className={cn(
        'whitespace-nowrap border-transparent',
        item.billing_mode === 'free' ? 'bg-success/10 text-success' : 'bg-info/10 text-info',
      )}
      size="sm"
      variant="flat"
    >
      {t(`models.billing.${item.billing_mode}`)}
    </Chip>
  )
}

/** 完整状态与协议仅在展开层呈现，主行保持单一视觉焦点。 */
function ModelStateBadges({ className, item }: SummaryProps) {
  const { t } = useTranslation()
  const availableProtocols = item.available_protocols ?? []
  return (
    <div className={cn('flex min-w-0 flex-wrap items-center gap-2', className)}>
      <Chip className={cn('whitespace-nowrap', lifecycleStyles[item.lifecycle])} size="sm" variant="flat">
        {t(`models.lifecycle.${item.lifecycle}`)}
      </Chip>
      <Chip className={cn('whitespace-nowrap', runtimeStyles[item.runtime_status])} size="sm" variant="bordered">
        {t(`models.runtime.${item.runtime_status}`)}
      </Chip>
      {availableProtocols.map((protocol) => (
        <Chip key={protocol} className="whitespace-nowrap bg-surface-2 font-mono text-[0.6875rem] text-muted-foreground" size="sm" variant="flat">
          {t(`models.protocols.${protocol}`)}
        </Chip>
      ))}
    </div>
  )
}

function ModelCapabilitySummary({ className, item }: SummaryProps) {
  const { t, i18n } = useTranslation()
  const exactContext = item.context_window === null
    ? undefined
    : t('models.values.context', {
        value: formatExactContextWindow(item.context_window, i18n.resolvedLanguage),
      })
  return (
    <div className={cn('flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-xs leading-4 text-muted-foreground', className)}>
      <span className="inline-flex items-center gap-1 whitespace-nowrap" title={exactContext}>
        <Gauge className="size-3.5" aria-hidden="true" />
        {item.context_window === null
          ? t('models.values.contextUnknownShort')
          : t('models.values.contextShort', { value: formatContextWindow(item.context_window) })}
      </span>
      {item.supports_reasoning ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap"><BrainCircuit className="size-3.5" aria-hidden="true" />{t('models.capabilities.reasoning')}</span>
      ) : null}
      {item.supports_tool_calls ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap"><Wrench className="size-3.5" aria-hidden="true" />{t('models.capabilities.tool_calls')}</span>
      ) : null}
    </div>
  )
}

function ModelDescription({ className, item }: SummaryProps) {
  if (!item.description) return null
  return (
    <p
      className={cn('line-clamp-2 break-words text-[0.8125rem] leading-5 text-muted-foreground', className)}
      title={item.description}
    >
      {item.description}
    </p>
  )
}

/**
 * 模型卡片：桌面与移动端共用同一外观。
 * 视觉层级按「模型名 > 价格 > 能力与状态」排列，价格沿用 ModelPriceValue 的十进制原值约束。
 */
export function ModelCatalogEntry({ item, pricingScope, expanded, onToggle }: EntryProps) {
  const { t } = useTranslation()
  const detailsId = `model-details-${encodeURIComponent(item.model)}`
  return (
    <article
      className={cn(
        '@container group relative isolate flex flex-col overflow-hidden rounded-2xl',
        'border border-[var(--hairline)] bg-surface-1 p-4',
        'shadow-[0_1px_2px_rgb(0_0_0_/_0.18)] transition-[border-color,box-shadow,background-color] duration-200',
        'hover:border-info/30 hover:shadow-[0_8px_24px_-12px_rgb(0_0_0_/_0.55)]',
        expanded && 'border-info/25 bg-surface-2/25',
      )}
    >
      <ModelCatalogBrandWatermark
        item={item}
        expanded={expanded}
        className="right-0 top-0 h-24 w-44"
        markClassName="-right-4 size-32"
      />

      <div className="relative z-10 flex min-w-0 items-start gap-3">
        <div className="min-w-0 flex-1"><ModelCatalogIdentity item={item} size="showcase" /></div>
        <ModelPrimaryState item={item} />
      </div>

      <ModelDescription item={item} className="relative z-10 mt-2.5" />

      <div className="relative z-10 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <ModelCapabilitySummary item={item} />
      </div>

      <div className="relative z-10 mt-auto pt-4">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--hairline)] bg-surface-sunken/60 p-3 @min-[30rem]:grid-cols-3">
          <ModelPriceValue
            label={t(item.billing_mode === 'per_call' ? 'models.columns.requestPrice' : 'models.columns.input')}
            value={item.request_price ?? item.prices?.input}
            showLabel
            unit={item.billing_mode === 'per_call' ? 'per_request' : 'per_million'}
          />
          <ModelPriceValue label={t('models.columns.output')} value={item.prices?.output} showLabel />
          <ModelPriceValue label={t('models.columns.cacheRead')} value={item.prices?.cache_read} showLabel muted />
        </div>
      </div>

      <div className="relative z-10 mt-3 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="light"
          size="sm"
          className="-ml-2 shrink-0 text-muted-foreground"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={onToggle}
        >
          {t('models.actions.details')}
          <ChevronDown className={cn('size-3.5 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
        </Button>
      </div>

      <div className="relative z-10">
        <ModelCatalogMobileDetails
          id={detailsId}
          item={item}
          pricingScope={pricingScope}
          expanded={expanded}
        >
          <ModelStateBadges item={item} className="mb-3" />
        </ModelCatalogMobileDetails>
      </div>
    </article>
  )
}