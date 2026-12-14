import { useState } from 'react'
import { Button, Checkbox, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Select, SelectItem, Skeleton } from '@heroui/react'
import { KeyRound, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AdminChannel, AdminCredential } from '@/lib/api/generated/types.gen'
import {
  batchDeleteAdminCredentialIds,
  useAdminCredentialHealth,
  useAdminChannelCredentialCatalog,
  useDeleteAdminCredential,
  useUpdateAdminCredential,
} from './credential-api'
import { updateCredentialStatusRequest } from './credential-form-model'
import { CredentialItem } from './credential-item'
import { CredentialModelBulk } from './credential-model-bulk'
import { ChannelUsageSettings } from './channel-usage-settings'
import { credentialRuntimeState, supportsSparkShadow } from './credential-model'

type CredentialListProps = {
  channel: AdminChannel
  credentials: readonly AdminCredential[]
  loading: boolean
  loadError: boolean
  refreshing: boolean
  refreshError: boolean
  loadingMore: boolean
  hasNextPage: boolean
  active: boolean
  onRefresh: () => Promise<unknown>
  onLoadMore: () => Promise<unknown>
  onEdit: (credential: AdminCredential) => void
}

/** 管理账号池的快捷启停、分页和安全删除，完整编辑交给类型化 Sheet。 */
export function CredentialList(props: CredentialListProps) {
  const { i18n, t } = useTranslation()
  const updateMutation = useUpdateAdminCredential()
  const deleteMutation = useDeleteAdminCredential()
  const [deleting, setDeleting] = useState<AdminCredential>()
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState<number[]>([])
  const [batch, setBatch] = useState<AdminCredential[]>([])
  const [batchPending, setBatchPending] = useState(false)
  const [batchError, setBatchError] = useState(false)
  const sparkChannel = supportsSparkShadow(props.channel)
  const deleteCatalogQuery = useAdminChannelCredentialCatalog(
    props.channel.id,
    props.active,
  )
  const deleteCatalogReady = !sparkChannel || deleteCatalogQuery.isSuccess
  const deleteCatalog = sparkChannel ? deleteCatalogQuery.data ?? [] : props.credentials
  const shadowCount = deleteCatalog.filter((item) => item.parent_id === deleting?.id).length
  const catalog = deleteCatalogQuery.data ?? props.credentials
  const scoringEnabled = props.channel.health_scoring !== false
  const healthQuery = useAdminCredentialHealth(props.channel.id, catalog.map((item) => item.id), props.active && scoringEnabled && deleteCatalogQuery.isSuccess)
  const health = scoringEnabled ? healthQuery.data : undefined
  const healthById = new Map(health?.map((item) => [item.credential_id, item]))
  const healthFilter = filter === 'degraded' || filter === 'healthCooling'
  const visible = catalog.filter((item) => filter === 'all'
    || (filter === 'degraded' ? (healthById.get(item.id)?.weight_multiplier_micros ?? 1_000_000) < 1_000_000
      : filter === 'healthCooling' ? healthById.get(item.id)?.cooling
        : credentialRuntimeState(item) === filter))
  const selectedItems = catalog.filter((item) => selected.includes(item.id))
  const bulkReady = deleteCatalogQuery.isSuccess && !deleteCatalogQuery.isFetching && (!healthFilter || (healthQuery.isSuccess && healthQuery.data !== null && !healthQuery.isFetching))
  const toggleSelected = (id: number) => setSelected((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id])
  const refreshCredentials = () => Promise.all([props.onRefresh(), deleteCatalogQuery.refetch()])
  const removeBatch = async () => {
    if (!batch.length || batch.length > 2048) return
    setBatchPending(true); setBatchError(false)
    try {
      const result = await batchDeleteAdminCredentialIds(props.channel.id, batch.map((item) => item.id))
      setSelected((ids) => ids.filter((id) => !result.deleted.includes(id)))
      setBatch((items) => items.filter((item) => result.failed.includes(item.id)))
      setBatchError(result.failed.length > 0)
      await refreshCredentials()
    } catch { setBatchError(true) } finally { setBatchPending(false) }
  }


  const toggle = async (credential: AdminCredential) => {
    const status = credential.status === 'enabled' ? 'disabled' : 'enabled'
    const body = updateCredentialStatusRequest(credential, status)
    if (!body) return
    try {
      await updateMutation.mutateAsync({
        channelId: props.channel.id,
        credentialId: credential.id,
        body,
      })
    } catch {
      // 行内只呈现固定错误，服务端诊断与敏感字段留在安全边界内。
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await deleteMutation.mutateAsync({ channelId: props.channel.id, credentialId: deleting.id })
      setDeleting(undefined)
    } catch {
      // 保留确认框和目标 ID，管理员可以原事实重试。
    }
  }

  return (
    <>
      <section aria-labelledby="credential-list-title">
        <div className="flex min-h-10 items-center justify-between gap-3 border-b border-[var(--hairline)] pb-2">
          <div><h2 id="credential-list-title" className="text-sm font-semibold">{t('credentials.list.title')}</h2><p className="mt-0.5 text-[0.6875rem] text-muted-foreground">{t('credentials.list.loaded', { count: props.credentials.length })}</p></div>
          <Button type="button" isIconOnly size="sm" variant="light" aria-label={t('credentials.actions.refresh')} isDisabled={props.refreshing} onClick={() => void refreshCredentials()}><RefreshCw className={`size-3.5 ${props.refreshing ? 'animate-spin' : ''}`} aria-hidden="true" /></Button>
        </div>


        <div className="flex flex-wrap items-center gap-3 py-3 text-xs">
          <Checkbox isSelected={visible.length > 0 && visible.every((item) => selected.includes(item.id))} isDisabled={!bulkReady || visible.length === 0} size="sm" onValueChange={(checked) => setSelected(checked ? visible.map((item) => item.id) : [])}>{t('credentials.batch.selectFiltered', { defaultValue: '全选筛选结果' })}</Checkbox>
          <Select
            aria-label={t('credentials.batch.status', { defaultValue: '按状态筛选' })}
            className="w-40"
            items={[
              { key: 'all', label: t('credentials.batch.all', { defaultValue: '全部状态' }) },
              ...(health ? [
                { key: 'degraded', label: t('credentials.health.degraded') },
                { key: 'healthCooling', label: t('credentials.health.cooling') },
              ] : []),
              ...['available', 'pending', 'authorizationPending', 'autoDisabled', 'cooling', 'disabled', 'paused'].map((value) => ({ key: value, label: t(`credentials.runtime.${value}`) })),
            ]}
            selectedKeys={[filter]}
            size="sm"
            onSelectionChange={(keys) => {
              setFilter(String(Array.from(keys)[0] ?? 'all'))
              setSelected([])
            }}
          >
            {(item) => <SelectItem key={item.key}>{item.label}</SelectItem>}
          </Select>
          <Button type="button" size="sm" variant="bordered" isDisabled={!bulkReady || !selectedItems.length || selectedItems.length > 2048} onClick={() => { setBatchError(false); setBatch(selectedItems) }}><Trash2 className="size-4" aria-hidden="true" />{t('credentials.batch.deleteSelected', { defaultValue: '删除所选（{{count}}）', count: selectedItems.length })}</Button>
          {deleteCatalogQuery.isFetching ? <LoaderCircle className="size-4 animate-spin" aria-label={t('credentials.list.loading')} /> : null}
          {deleteCatalogQuery.isError ? <span role="alert" className="text-destructive">{t('credentials.delete.catalogError')}</span> : null}
          <ChannelUsageSettings channelId={props.channel.id} />
          <CredentialModelBulk channelId={props.channel.id} credentials={catalog} selectedIds={selected} ready={deleteCatalogQuery.isSuccess && !deleteCatalogQuery.isFetching} />
        </div>

        {props.loading ? (
          <div className="grid gap-2 py-3" aria-label={t('credentials.list.loading')}>{[0, 1, 2].map((item) => <Skeleton key={item} className="h-24 rounded-xl" />)}</div>
        ) : props.loadError ? (
          <div role="alert" className="my-3 rounded-xl border border-destructive/25 bg-destructive/8 p-4"><p className="text-xs text-destructive">{t('credentials.errors.load')}</p><Button type="button" size="sm" variant="bordered" className="mt-3" onClick={() => void refreshCredentials()}>{t('credentials.actions.retry')}</Button></div>
        ) : visible.length === 0 ? (
          <div className="grid min-h-48 place-items-center border-b border-[var(--hairline)] text-center"><div><KeyRound className="mx-auto size-5 text-muted-foreground" aria-hidden="true" /><h3 className="mt-3 text-sm font-semibold">{t('credentials.empty.title')}</h3><p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">{t('credentials.empty.description')}</p></div></div>
        ) : (
          <div className="divide-y divide-[var(--hairline)] border-b border-[var(--hairline)]">
            {visible.map((credential) => (
              <CredentialItem
                key={credential.id}
                channelType={props.channel.type}
                credential={credential}
                health={healthById.get(credential.id)}
                parent={credential.parent_id ? catalog.find((item) => item.id === credential.parent_id) : undefined}
                language={i18n.language}
                pending={updateMutation.isPending && updateMutation.variables?.credentialId === credential.id}
                active={props.active}
                selected={selected.includes(credential.id)}
                onSelect={() => toggleSelected(credential.id)}
                onToggle={(item) => { void toggle(item) }}
                onEdit={props.onEdit}
                onDelete={setDeleting}
                onRefresh={refreshCredentials}
              />
            ))}
          </div>
        )}

        {props.refreshError || updateMutation.isError ? <p role="alert" className="mt-3 text-xs text-destructive">{t(props.refreshError ? 'credentials.errors.refresh' : 'credentials.errors.update')}</p> : null}
        {props.hasNextPage ? <Button type="button" variant="bordered" className="mt-3 w-full" isDisabled={props.loadingMore} onClick={() => props.onLoadMore()}>{props.loadingMore ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}{t('credentials.actions.loadMore')}</Button> : null}
      </section>

      <Modal
        backdrop="blur"
        hideCloseButton
        isDismissable={false}
        isOpen={deleting !== undefined}
        onOpenChange={(open) => { if (!open && !deleteMutation.isPending) setDeleting(undefined) }}
      >
        <ModalContent>
          {() => (
            <>
              <ModalHeader className="grid gap-1.5">
                <h2 className="text-base font-semibold">{t('credentials.delete.title')}</h2>
                <p className="text-sm leading-5 font-normal text-muted-foreground">{t(!deleteCatalogReady ? deleteCatalogQuery.isError ? 'credentials.delete.catalogError' : 'credentials.delete.catalogLoading' : shadowCount > 0 ? 'credentials.delete.cascadeDescription' : 'credentials.delete.description', { id: deleting?.id ?? '', count: shadowCount })}</p>
              </ModalHeader>
              <ModalBody className="gap-3">
                {deleteCatalogQuery.isError ? <div><Button type="button" size="sm" variant="bordered" onClick={() => deleteCatalogQuery.refetch()}>{t('credentials.actions.retry')}</Button></div> : null}
                {deleteMutation.isError ? <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-normal text-destructive">{t('credentials.errors.delete')}</p> : null}
              </ModalBody>
              <ModalFooter>
                <Button variant="light" isDisabled={deleteMutation.isPending} onPress={() => setDeleting(undefined)}>{t('credentials.actions.cancel')}</Button>
                <Button color="danger" variant="flat" isDisabled={deleteMutation.isPending || !deleteCatalogReady} onPress={() => void remove()}>
                  {deleteMutation.isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
                  {t('credentials.actions.delete')}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={batch.length > 0} isDismissable={!batchPending} onOpenChange={(open) => { if (!open && !batchPending) setBatch([]) }}>
        <ModalContent><ModalHeader>{t('credentials.batch.confirmTitle', { defaultValue: '批量删除凭据' })}</ModalHeader><ModalBody><p className="text-sm">{t('credentials.batch.confirm', { defaultValue: '将软删除 {{count}} 个凭据及其影子后代，相关路由绑定将失效。请确认所选状态和数量。', count: batch.length })}</p>{batchError ? <p role="alert" className="text-xs text-danger">{t('credentials.errors.delete')}</p> : null}</ModalBody><ModalFooter><Button variant="light" isDisabled={batchPending} onPress={() => setBatch([])}>{t('credentials.actions.cancel')}</Button><Button color="danger" isDisabled={batchPending} onPress={() => void removeBatch()}>{t('credentials.actions.delete')}</Button></ModalFooter></ModalContent>
      </Modal>
    </>
  )
}
