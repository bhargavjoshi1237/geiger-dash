'use server'

import { createClient } from '@/utils/supabase/server'
import { requestOrigin } from '@/lib/auth/request-origin'

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Emails a password reset link through Supabase's recovery flow. The answer is
// the same whether or not the address has an account; real failures are logged.
export async function requestPasswordReset(formData) {
  const email = String(formData.get('email') || '').trim()
  if (!EMAIL_SHAPE.test(email)) {
    return { ok: false, error: 'Enter a valid email address.' }
  }

  const supabase = await createClient()
  const origin = await requestOrigin()
  const { error } = await supabase.auth.resetPasswordForEmail(
    email,
    origin ? { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent('/reset-password')}` } : undefined
  )
  if (error) console.error('[auth.password-reset]', error.status, error.code || error.message)

  return { ok: true }
}
