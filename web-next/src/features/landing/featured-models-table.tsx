import Anthropic from '@lobehub/icons/es/Anthropic/components/Mono'
import DeepSeek from '@lobehub/icons/es/DeepSeek/components/Color'
import Gemini from '@lobehub/icons/es/Gemini/components/Color'
import Grok from '@lobehub/icons/es/Grok/components/Mono'
import OpenAI from '@lobehub/icons/es/OpenAI/components/Mono'
import { ArrowRight, Check, Copy, Info, Sparkles } from 'lucide-react'
import type { ComponentType } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'

import { copyText } from '@/lib/clipboard'
import { cn } from '@/lib/utils'

type GroupKey = 'ultraReasoning' | 'ultraGeneral' | 'primaryFast' | 'reasoning' | 'lowLatency' | 'costFirst'

interface FeaturedModel {
  id: string
  name: string
  provider: string
  context: string
  group: GroupKey
  groupType: 'primary' | 'ultra' | 'reasoning' | 'eco'
  inputPrice: string
  outputPrice: string
  Icon: ComponentType<{ className?: string }>
}

/**
 * 首页展示用的示例模型。
 * 落地页按约定不请求模型目录接口，这里只说明展示形式；
 * 实际可用的模型与价格以模型广场为准，页面上已标注为示例。
 */
const featuredModels: FeaturedModel[] = [
  {
    id: 'claude-opus-5-5',
    name: 'Claude Opus 5.5',
    provider: 'Anthropic',
    context: '200K',
    group: 'ultraReasoning',
    groupType: 'ultra',
    inputPrice: '¥18.00',
    outputPrice: '¥90.00',
    Icon: Anthropic,
  },
  {
    id: 'gpt-6.1-sol',
    name: 'GPT-6.1 Sol',
    provider: 'OpenAI',
    context: '400K',
    group: 'ultraGeneral',
    groupType: 'ultra',
    inputPrice: '¥12.00',
    outputPrice: '¥60.00',
    Icon: OpenAI,
  },
  {
    id: 'claude-sonnet-5-5',
    name: 'Claude Sonnet 5.5',
    provider: 'Anthropic',
    context: '200K',
    group: 'primaryFast',
    groupType: 'primary',
    inputPrice: '¥3.60',
    outputPrice: '¥18.00',
    Icon: Anthropic,
  },
  {
    id: 'deepseek-flash',
    name: 'DeepSeek Flash',
    provider: 'DeepSeek',
    context: '128K',
    group: 'reasoning',
    groupType: 'reasoning',
    inputPrice: '¥0.38',
    outputPrice: '¥1.52',
    Icon: DeepSeek,
  },
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google',
    context: '1M',
    group: 'lowLatency',
    groupType: 'primary',
    inputPrice: '¥0.07',
    outputPrice: '¥0.28',
    Icon: Gemini,
  },
  {
    id: 'grok-4.7',
    name: 'Grok 4.7',
    provider: 'xAI',
    context: '256K',
    group: 'costFirst',
    groupType: 'eco',
    inputPrice: '¥0.25',
    outputPrice: '¥0.75',
    Icon: Grok,
  },
]

const groupLabelKey = (group: GroupKey) => 'landing.catalog.groups.' + group

export function FeaturedModelsTable() {
  const { t } = useTranslation()
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopy = async (id: string) => {
    const success = await copyText(id)
    if (success) {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    }
  }

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <div className="flex flex-col gap-6 border-b border-[var(--hairline)] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <Sparkles className="size-3.5" />
            <span>{t('landing.catalog.eyebrow')}</span>
          </div>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t('landing.catalog.heading')}
          </h2>
          <p className="mt-2.5 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            {t('landing.catalog.note')}
          </p>
        </div>

        <RouterLink
          to="/models"
          className="group inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
        >
          <span>{t('landing.catalog.viewAll')}</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </RouterLink>
      </div>

      {/* 示例披露放在表格正上方：读者先看到说明，再看到数字 */}
      <p className="mt-6 flex items-start gap-2 rounded-xl border border-[var(--hairline)] bg-surface-sunken/60 px-3.5 py-2.5 text-xs leading-5 text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>{t('landing.catalog.sampleNote')}</span>
      </p>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-surface-1/70 shadow-xs backdrop-blur-sm">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--hairline)] bg-surface-sunken/60 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              <th className="px-6 py-3.5">{t('landing.catalog.columnModel')}</th>
              <th className="px-5 py-3.5">{t('landing.catalog.columnGroup')}</th>
              <th className="px-5 py-3.5">{t('landing.catalog.columnInput')}</th>
              <th className="px-5 py-3.5">{t('landing.catalog.columnOutput')}</th>
              <th className="px-6 py-3.5 text-right">{t('landing.catalog.modelId')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--hairline)] text-sm">
            {featuredModels.map((item) => {
              const Icon = item.Icon
              const isCopied = copiedId === item.id

              return (
                <tr key={item.id} className="group transition-colors hover:bg-surface-2/60">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--hairline)] bg-surface-2">
                        <Icon className="size-4.5 text-foreground" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground transition-colors group-hover:text-primary">
                            {item.name}
                          </span>
                          <span className="rounded border border-[var(--hairline)] bg-surface-2 px-1.5 py-0.5 font-mono text-[0.625rem] text-muted-foreground">
                            {item.context}
                          </span>
                          <span className="rounded border border-[var(--hairline)] px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
                            {t('landing.catalog.sampleBadge')}
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground">{item.provider}</span>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
                        item.groupType === 'primary' && 'border-primary/25 bg-primary/10 text-primary',
                        item.groupType === 'ultra' && 'border-success/25 bg-success/10 text-success',
                        item.groupType === 'reasoning' && 'border-amber-500/25 bg-amber-500/10 text-amber-500 dark:text-amber-400',
                        item.groupType === 'eco' && 'border-info/25 bg-info/10 text-info',
                      )}
                    >
                      <span className="size-1 rounded-full bg-current" />
                      {t(groupLabelKey(item.group))}
                    </span>
                  </td>

                  <td className="px-5 py-4 font-mono text-xs font-medium text-foreground">{item.inputPrice}</td>
                  <td className="px-5 py-4 font-mono text-xs font-medium text-foreground">{item.outputPrice}</td>

                  <td className="px-6 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleCopy(item.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--hairline)] bg-surface-2/80 px-2.5 py-1 font-mono text-xs text-muted-foreground transition-all hover:border-primary/40 hover:bg-surface-2 hover:text-foreground active:scale-95"
                      title={t('landing.catalog.copy', { model: item.id })}
                    >
                      {isCopied ? (
                        <>
                          <Check className="size-3 text-success" />
                          <span className="font-medium text-success">{t('landing.catalog.copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          <span>{item.id}</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
