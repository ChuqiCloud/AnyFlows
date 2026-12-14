import { cn } from '@/lib/utils'

const plans = new Map<string, [string, string]>([
  ['free', ['Free', 'bg-slate-100 text-slate-800 dark:bg-slate-400/15 dark:text-slate-300']],
  ['go', ['Go', 'bg-cyan-100 text-cyan-800 dark:bg-cyan-400/15 dark:text-cyan-300']],
  ['plus', ['Plus', 'bg-blue-100 text-blue-800 dark:bg-blue-400/15 dark:text-blue-300']],
  ['prolite', ['Pro Lite', 'bg-indigo-100 text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-300']],
  ['pro', ['Pro', 'bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-300']],
  ['team', ['Team', 'bg-teal-100 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300']],
  ['business', ['Business', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300']],
  ['enterprise', ['Enterprise', 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300']],
  ['edu', ['Edu', 'bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-300']],
])

export function CodexPlanBadge({ plan }: { plan?: string | null }) {
  const badge = plan && plans.get(plan)
  if (!badge) return null
  const [label, colors] = badge
  return <span className={cn('inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-semibold', colors)}>{label}</span>
}
