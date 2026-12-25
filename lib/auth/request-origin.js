import { headers } from 'next/headers'

// Best-effort origin for links Supabase emails out, derived from the incoming
// request (works across localhost / preview / prod without an env var).
export async function requestOrigin() {
  const h = await headers()
  const host = h.get('x-forwarded-host') || h.get('host')
  const proto = h.get('x-forwarded-proto') || 'https'
  return host ? `${proto}://${host}` : ''
}
