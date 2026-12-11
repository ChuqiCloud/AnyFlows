import { useEffect, useMemo, useState } from 'react'
import { Checkbox, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Skeleton } from '@heroui/react'
import { Cpu, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { findModelLogo, findProviderLogo } from '@/components/brand/model-logos'
import { EMPTY_MODEL_CATALOG_FILTERS, useModelCatalog } from '@/features/models/model-api'
import type { ModelCatalogItem } from '@/lib/api/generated/types.gen'
import { PoolButton as Button } from './merchant-pool-ui'

type MerchantModelBatchPickerProps = {
  excludedModels: string[]
  capacity: number
  onAdd: (models: string[]) => void
  onClose: () => void
}

/** 一次从目录勾选多个模型；目录价只作参考，商户售价以报价预览和审核为准。 */
export function MerchantModelBatchPicker({ excludedModels, capacity, onAdd, onClose }: MerchantModelBatchPickerProps) {
  const { t } = useTranslation()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const catalog = useModelCatalog(search, EMPTY_MODEL_CATALOG_FILTERS, true)
  const models = useMemo(() => catalog.data?.pages.flatMap((page) => page.models) ?? [], [catalog.data])
  const searchPending = search !== searchInput.trim()
  const full = selected.length >= capacity

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const toggle = (model: string, checked: boolean) => {
    setSelected((current) => checked ? [...new Set([...current, model])] : current.filter((item) => item !== model))
  }

  return <Modal isOpen size="3xl" scrollBehavior="inside" onOpenChange={(open) => { if (!open) onClose() }}>
    <ModalContent className="min-w-0 bg-surface-1 text-foreground">
      <ModalHeader className="flex flex-col items-start gap-1">
        <span>{t('merchantPool.batchPicker.title')}</span>
        <span className="text-xs font-normal leading-5 text-muted-foreground">{t('merchantPool.batchPicker.priceHint')}</span>
      </ModalHeader>
      <ModalBody className="gap-3">
        <Input autoFocus type="search" size="sm" aria-label={t('merchantPool.batchPicker.search')} placeholder={t('merchantPool.modelPicker.searchPlaceholder')} value={searchInput} onValueChange={setSearchInput} startContent={<Search className="size-3.5 text-muted-foreground" aria-hidden="true" />} />
        {catalog.isPending || searchPending ? <div role="status" aria-label={t('merchantPool.modelPicker.loading')} className="grid gap-1.5">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-12 rounded-md" />)}</div> : <>
          {catalog.isError ? <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-xs text-warning"><p>{t('merchantPool.modelPicker.error')}</p><Button type="button" size="sm" variant="flat" isDisabled={catalog.isFetching} onPress={() => void (catalog.isFetchNextPageError ? catalog.fetchNextPage() : catalog.refetch())}>{t('merchantPool.retry')}</Button></div> : null}
          {models.length > 0 ? <div role="group" aria-label={t('merchantPool.batchPicker.title')} className="max-h-80 overflow-y-auto rounded-md border border-[var(--hairline)] bg-background p-1">
            {models.map((model) => {
              const unavailable = excludedModels.includes(model.model)
              const checked = selected.includes(model.model)
              const ModelIcon = findModelLogo(model.model)?.Icon ?? findProviderLogo(model.provider)?.Icon ?? Cpu
              return <Checkbox key={model.model} size="sm" classNames={{ base: 'm-0 w-full max-w-none gap-2 rounded-md px-2 py-2 hover:bg-surface-2', label: 'min-w-0 w-full' }}
                isSelected={checked} isDisabled={unavailable || (!checked && full)}
                aria-label={model.model} onValueChange={(value) => toggle(model.model, value)}>
                <span className="flex min-w-0 items-center gap-2">
                  <ModelIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-xs">{model.model}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{model.display_name} · {model.provider}</span>
                  </span>
                  {unavailable ? <span className="shrink-0 text-[11px] text-muted-foreground">{t('merchantPool.modelPicker.alreadyAdded')}</span>
                    : <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{priceLabel(model, t)}</span>}
                </span>
              </Checkbox>
            })}
          </div> : !catalog.isError ? <p role="status" className="rounded-md border border-dashed border-[var(--hairline)] p-3 text-xs leading-5 text-muted-foreground">{t('merchantPool.batchPicker.empty')}</p> : null}
          {catalog.hasNextPage ? <Button type="button" size="sm" variant="light" className="justify-self-start" isDisabled={catalog.isFetchingNextPage} onPress={() => void catalog.fetchNextPage()}>{t(catalog.isFetchingNextPage ? 'merchantPool.modelPicker.loading' : 'merchantPool.modelPicker.more')}</Button> : null}
        </>}
        <p className="text-[11px] leading-5 text-muted-foreground">{t('merchantPool.batchPicker.capacity', { count: capacity, selected: selected.length })}</p>
      </ModalBody>
      <ModalFooter className="flex-wrap">
        <Button type="button" size="sm" variant="flat" onPress={onClose}>{t('merchantPool.cancel')}</Button>
        <Button type="button" size="sm" color="primary" isDisabled={selected.length === 0} onPress={() => onAdd(selected)}>{t('merchantPool.batchPicker.add', { count: selected.length })}</Button>
      </ModalFooter>
    </ModalContent>
  </Modal>
}

function priceLabel(model: ModelCatalogItem, t: (key: string, values?: Record<string, string | number>) => string) {
  if (model.billing_mode === 'free') return t('merchantPool.batchPicker.free')
  if (model.billing_mode === 'per_call') return model.request_price ? t('merchantPool.batchPicker.perCall', { price: model.request_price }) : t('merchantPool.batchPicker.noPrice')
  if (!model.prices) return t('merchantPool.batchPicker.noPrice')
  return t('merchantPool.batchPicker.perToken', { input: model.prices.input, output: model.prices.output })
}