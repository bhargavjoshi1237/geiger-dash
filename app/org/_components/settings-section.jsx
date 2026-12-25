import { Label } from '@geiger/ui'
import { cn } from '@/lib/utils'

// One settings block, flat on the dialog: a titled row with an optional aside, then the body. Stack them inside `divide-y`.
export function SettingsSection({ title, description, aside, children, bodyClassName }) {
  return (
    <section>
      <header className={cn('flex items-center justify-between gap-4 px-6 pt-5', !children && 'pb-5')}>
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          {description ? <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{description}</p> : null}
        </div>
        {aside ? <div className="flex shrink-0 items-center gap-3">{aside}</div> : null}
      </header>
      {children ? <div className={cn('px-6 pb-6 pt-4', bodyClassName)}>{children}</div> : null}
    </section>
  )
}

// Actions that close a settings tab, set off by a hairline.
export function SettingsSectionFooter({ children }) {
  return <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">{children}</div>
}

// Label + control pair inside a settings section body.
export function SettingsField({ id, label, className, children }) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}
