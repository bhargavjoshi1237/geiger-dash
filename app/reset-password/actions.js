'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { getUser } from '@/supabase/user/getUser'

// Saves the new password for the session the emailed link opened, then ends the
// account's other sessions so nobody stays signed in with the old password.
export async function setNewPassword(password) {
  const supabase = await createClient()
  const user = await getUser(supabase)
  if (!user) return { ok: false, expired: true, error: 'That reset link has expired. Request a new one.' }

  const next = String(password ?? '')
  if (next.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' }

  const { error } = await supabase.auth.updateUser({ password: next })
  if (error) return { ok: false, error: error.message }

  const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' })
  if (signOutError) console.error('[auth.password-reset.sessions]', signOutError.message)

  revalidatePath('/', 'layout')
  return { ok: true, othersSignedOut: !signOutError }
}
