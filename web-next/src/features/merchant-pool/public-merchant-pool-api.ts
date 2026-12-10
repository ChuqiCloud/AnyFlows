import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api'
import type { MerchantCatalogService, MerchantModelProvider, MerchantPool, PoolPage } from './merchant-pool-model'

type PublicPool = Pick<MerchantPool, 'id' | 'name' | 'description'>
type PublicService = Pick<MerchantCatalogService, 'id' | 'pool_id' | 'merchant_id' | 'merchant_name' | 'name' | 'description' | 'protocol' | 'models' | 'updated_at'>
type CatalogFilters = { page: number; model?: string; provider?: string; protocol?: string }

const url = '/api/public/merchant-pools'
const key = ['public-merchant-pools'] as const

async function publicGet<T>(url: string, signal: AbortSignal, query?: Record<string, unknown>) {
  const { data } = await apiClient.get<{ 200: T }, unknown, true>({ url, signal, query, throwOnError: true })
  return data
}

export function usePublicMerchantPools(page: number) {
  return useQuery({
    queryKey: [...key, page],
    queryFn: ({ signal }) => publicGet<PoolPage<PublicPool>>(url, signal, { page, page_size: 100 }),
  })
}

export function usePublicMerchantCatalog(poolId: number | undefined, filters: CatalogFilters) {
  return useQuery({
    queryKey: [...key, poolId, 'services', filters],
    enabled: poolId !== undefined,
    queryFn: ({ signal }) => publicGet<PoolPage<PublicService>>(`${url}/${poolId}/services`, signal, filters),
  })
}

export function usePublicMerchantProviders(poolId: number | undefined) {
  return useQuery({
    queryKey: [...key, poolId, 'providers'],
    enabled: poolId !== undefined,
    queryFn: ({ signal }) => publicGet<{ providers: MerchantModelProvider[] }>(`${url}/${poolId}/model-providers`, signal),
  })
}

export function usePublicMerchantService(poolId?: number, serviceId?: number) {
  return useQuery({
    queryKey: [...key, poolId, 'service', serviceId],
    enabled: poolId !== undefined && serviceId !== undefined,
    queryFn: ({ signal }) => publicGet<PublicService>(`${url}/${poolId}/services/${serviceId}`, signal),
  })
}
