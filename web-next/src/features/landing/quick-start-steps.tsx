import { ArrowRight, Boxes, Check, Code2, Copy, KeyRound, Sparkles, Terminal } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'

import { copyText } from '@/lib/clipboard'

import { useLandingBaseUrl } from './use-landing-models'

const CLIENTS = ['Claude Code', 'Cursor', 'Cline', 'OpenAI SDK']

export function QuickStartSteps() {
  const { t } = useTranslation()
  const [copiedKey, setCopiedKey] = useState(false)
  const baseUrl = useLandingBaseUrl()

  const handleCopySampleKey = async () => {
    const success = await copyText('export OPENAI_BASE_URL="' + baseUrl + '/v1"' + String.fromCharCode(10) + 'export OPENAI_API_KEY="sk-anyflows-..."')
    if (success) {
      setCopiedKey(true)
      setTimeout(() => setCopiedKey(false), 2000)
    }
  }

  return (
    <section className="border-t border-[var(--hairline)] bg-surface-sunken/40 py-20 sm:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <Sparkles className="size-3.5" />
              <span>{t('landing.quickStart.eyebrow')}</span>
            </div>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {t('landing.quickStart.title')}
            </h2>
            <p className="mt-2.5 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              {t('landing.quickStart.description')}
            </p>
          </div>

          <RouterLink
            to="/api"
            className="group inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
          >
            <span>{t('landing.quickStart.apiDocs')}</span>
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </RouterLink>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="relative flex flex-col justify-between rounded-2xl border border-[var(--hairline)] bg-surface-1 p-6 shadow-xs transition-all hover:-translate-y-1 hover:border-primary/40">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tracking-wider text-primary">
                  {t('landing.quickStart.step', { number: '01' })}
                </span>
                <Boxes className="size-4 text-muted-foreground" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">{t('landing.quickStart.models.title')}</h3>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{t('landing.quickStart.models.description')}</p>
            </div>
            <RouterLink to="/models" className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-primary hover:underline">
              {t('landing.quickStart.models.browse')} <ArrowRight className="size-3.5" aria-hidden="true" />
            </RouterLink>
          </div>

          <div className="relative flex flex-col justify-between rounded-2xl border border-[var(--hairline)] bg-surface-1 p-6 shadow-xs transition-all hover:-translate-y-1 hover:border-primary/40">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tracking-wider text-primary">
                  {t('landing.quickStart.step', { number: '02' })}
                </span>
                <KeyRound className="size-4 text-muted-foreground" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">{t('landing.quickStart.key.title')}</h3>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{t('landing.quickStart.key.description')}</p>
            </div>
            <div className="mt-6 rounded-xl border border-[var(--hairline)] bg-surface-sunken p-3 font-mono text-[0.6875rem]">
              <div className="text-muted-foreground"># {t('landing.quickStart.key.ready')}</div>
              <div className="mt-1 truncate font-semibold text-success">sk-anyflows-9x7c••••••••</div>
              <div className="mt-1 text-[0.625rem] text-muted-foreground">{t('landing.quickStart.key.billing')}</div>
            </div>
          </div>

          <div className="relative flex flex-col justify-between rounded-2xl border border-[var(--hairline)] bg-surface-1 p-6 shadow-xs transition-all hover:-translate-y-1 hover:border-primary/40">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tracking-wider text-primary">
                  {t('landing.quickStart.step', { number: '03' })}
                </span>
                <Code2 className="size-4 text-muted-foreground" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">{t('landing.quickStart.client.title')}</h3>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{t('landing.quickStart.client.description')}</p>
            </div>
            <div className="mt-6 flex flex-wrap gap-1.5 pt-1">
              {CLIENTS.map((client) => (
                <span key={client} className="rounded-md border border-[var(--hairline)] bg-surface-sunken px-2 py-1 text-[0.6875rem] font-medium text-foreground">
                  {client}
                </span>
              ))}
            </div>
          </div>

          <div className="relative flex flex-col justify-between rounded-2xl border border-primary/30 bg-gradient-to-b from-primary/8 via-surface-1 to-surface-1 p-6 shadow-xs transition-all hover:-translate-y-1 hover:border-primary/60">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tracking-wider text-primary">
                  {t('landing.quickStart.step', { number: '04' })}
                </span>
                <Terminal className="size-4 text-primary" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">{t('landing.quickStart.endpoint.title')}</h3>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{t('landing.quickStart.endpoint.description')}</p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                onClick={handleCopySampleKey}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--hairline)] bg-surface-sunken p-2.5 font-mono text-[0.6875rem] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                <span className="truncate">export OPENAI_BASE_URL=...</span>
                {copiedKey ? <Check className="size-3.5 shrink-0 text-success" /> : <Copy className="size-3.5 shrink-0" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
