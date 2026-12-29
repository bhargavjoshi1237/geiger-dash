import { MeterRow } from '@/components/billing/meter-row'

// An organization's AI credits as rows: the plan's monthly amount, then what it has on top.
export function CreditRows({ view }) {
  return (
    <ul className="divide-y divide-border">
      {view.plan ? <MeterRow name="Plan credits" {...view.plan} /> : null}
      <MeterRow {...view.extra} />
    </ul>
  )
}
