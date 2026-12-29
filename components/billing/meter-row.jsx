import { Progress, cn } from '@geiger/ui'

// One measured amount: name and note on the left, bar in the middle, count on the right. No percent means no bar.
export function MeterRow({ name, note, percent = null, count, status, alert = false }) {
  return (
    <li className="grid grid-cols-2 items-center gap-y-3 py-4 sm:grid-cols-3">
      <div className="min-w-0 pr-4">
        <p className="text-sm font-medium text-foreground">{name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
      </div>
      {/* The count beside it says the same thing, so screen readers skip the bar. */}
      {percent != null ? (
        <Progress
          aria-hidden="true"
          value={percent}
          className="order-last col-span-2 h-1.5 bg-surface-strong sm:order-none sm:col-span-1"
        />
      ) : (
        <span className="hidden sm:block" />
      )}
      <div className="text-right">
        <p className="text-sm font-medium tabular-nums text-foreground">{count}</p>
        <p className={cn('mt-0.5 text-xs tabular-nums', alert ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>{status}</p>
      </div>
    </li>
  )
}
