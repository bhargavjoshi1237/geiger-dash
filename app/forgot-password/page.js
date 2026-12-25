import { ForgotPasswordForm } from './forgot-password-form'

export const metadata = {
  title: "Reset your password",
  robots: { index: false, follow: true },
}

export default async function ForgotPasswordPage({ searchParams }) {
  const params = await searchParams

  return <ForgotPasswordForm linkExpired={params?.error === 'link_expired'} />
}
