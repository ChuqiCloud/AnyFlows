import { useTranslation } from 'react-i18next'

interface UseCaseItem {
  quote: string
  author: string
  role: string
  avatar: string
}

/**
 * 使用场景：说明三类接入方式，不带评分与用户背书。
 * 文案来自 landing.testimonials.items，标题与说明字段沿用原词条名。
 */
export function DeveloperTestimonials() {
  const { t } = useTranslation()
  const rawItems = t('landing.testimonials.items', { returnObjects: true })
  const items: UseCaseItem[] = Array.isArray(rawItems) ? (rawItems as UseCaseItem[]) : []

  return (
    <section className="border-t border-[var(--hairline)] bg-surface-sunken/40 py-20 sm:py-24">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            {t('landing.testimonials.eyebrow')}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
            {t('landing.testimonials.heading')}
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
            {t('landing.testimonials.subheading')}
          </p>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <article
              key={item.author + '-' + index}
              className="group relative flex flex-col justify-between rounded-xl border border-[var(--hairline)] bg-surface-1 p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold tracking-wider text-primary">{item.avatar}</span>
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                    {item.role}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">{item.author}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.quote}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
