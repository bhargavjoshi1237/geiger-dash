import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { getUser } from '@/supabase/user/getUser'
import { ResetPasswordForm } from './reset-password-form'

export const metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
}

// Reached from the emailed link, which /auth/callback has already turned into a session.
export default async function ResetPasswordPage() {
  const supabase = await createClient()
  const user = await getUser(supabase)

  if (!user) {
    redirect('/forgot-password?error=link_expired')
  }

  return <ResetPasswordForm email={user.email || ''} />
}
