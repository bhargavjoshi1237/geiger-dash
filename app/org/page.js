import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { Header } from '@/components/header'
import { GridBackdrop } from '@/components/grid-backdrop'
import { createClient } from '@/utils/supabase/server'
import { requireUser } from '@/supabase/user/getUser'
import { getUserOrganizations } from '@/lib/org/membership'
import { getMyPendingJoinRequests } from '@/lib/org/join-requests'
import { getOrgBySubdomain } from '@/lib/domains/store'
import { inviteErrorText } from '@/lib/org/invite-errors'
import { OrganizationsClient } from './organizations-client'

export const dynamic = 'force-dynamic'

export default async function OrganizationsPage({ searchParams }) {
  const params = await searchParams
  const supabase = await createClient()
  const user = await requireUser(supabase, '/login?next=org')

  const [{ organizations, error: loadError }, pendingRequests] = await Promise.all([
    getUserOrganizations(supabase, user.id),
    getMyPendingJoinRequests(supabase),
  ])

  // On a subdomain host (set by middleware), pin the page to that one org.
  const subdomain = (await headers()).get('x-geiger-subdomain') || ''
  let scope = null
  let targetId = null
  if (subdomain) {
    const target = await getOrgBySubdomain(subdomain)
    if (!target) {
      scope = { subdomain, orgName: '', status: 'not-found' }
    } else {
      targetId = target.id
      const isMember = organizations.some((org) => org.id === target.id)
      scope = {
        subdomain,
        orgName: target.name,
        status: isMember ? 'member' : 'not-member',
      }
    }
  }

  // New users with no organization go through onboarding — but never bounce a
  // subdomain visitor (they may have other orgs) or on a read that errored.
  if (!scope && !loadError && organizations.length === 0) {
    redirect(inviteErrorText(params?.error) ? `/onboarding?error=${params.error}` : '/onboarding')
  }

  // When pinned to an org the viewer belongs to, show only that one.
  const visibleOrganizations =
    scope?.status === 'member'
      ? organizations.filter((org) => org.id === targetId)
      : organizations

  const error =
    loadError ||
    (typeof params?.error === 'string' ? decodeURIComponent(params.error) : '')

  return (
    <div className="geiger-flow-palette flex min-h-screen w-full flex-col overflow-x-clip bg-background text-foreground">
      <GridBackdrop variant="subtle" />
      <Header megaMenue={false} />
      <OrganizationsClient
        organizations={visibleOrganizations}
        userId={user.id}
        searchState={{
          created: params?.created === '1',
          joined: params?.joined === '1',
          error,
        }}
        scope={scope}
        pendingRequests={pendingRequests}
        openMembersFor={typeof params?.members === 'string' ? params.members : ''}
      />
    </div>
  )
}
