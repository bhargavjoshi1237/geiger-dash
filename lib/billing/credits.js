// Reads an organization's AI credits through public.ai_credits, which answers its members only.
import { createClient } from '@/utils/supabase/server'

// PostgREST and Postgres codes for a function that isn't in the database yet.
const MISSING_FUNCTION = new Set(['PGRST202', '42883'])

const amount = (value) => (Number(value) > 0 ? Number(value) : 0)

// The balance, or null when it can't be read; nothing is shown or sold without it. ai_add_topup comes in the same migration.
export async function getAiCredits(organizationId) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('ai_credits', { p_org: organizationId })
  if (error && !MISSING_FUNCTION.has(error.code)) console.error('[billing.getAiCredits]', error.message)
  if (error || !data) return null

  return {
    active: data.active === true,
    included: amount(data.allowance),
    used: amount(data.used),
    extra: amount(data.extra),
    left: amount(data.left),
    resetsAt: data.resetsAt ?? null,
    recent: (Array.isArray(data.recent) ? data.recent : []).map((app) => ({ appId: app.product, credits: amount(app.credits) })),
  }
}
