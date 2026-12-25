import { Label } from '@geiger/ui'
import { cn } from '@/lib/utils'

// One settings block: bordered card, a titled header row with an optional aside,
// and a body. Shared by the settings tabs so every tab keeps the same rhythm.
export function SettingsSection({ title, description, aside, children, bodyClassName }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{title}</p>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </header>
      {children ? <div className={cn('p-4', bodyClassName)}>{children}</div> : null}
    </section>
  )
}

// Actions attached to the bottom of a SettingsSection (used with bodyClassName="p-0").
export function SettingsSectionFooter({ children }) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">{children}</div>
  )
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
