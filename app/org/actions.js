'use server'

import { cookies, headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireUser } from '@/supabase/user/getUser'
import { sendTemplateEmail } from '@/lib/email/send'
import { notifyJoinDecided, notifyMemberRemoved, notifyRoleChanged } from '@/lib/notifications/send'
import { listPendingJoinRequests, requestToJoin } from '@/lib/org/join-requests'

function cleanText(value) {
  return String(value || '').trim()
}

// Org display name for notification copy; null when unreadable.
async function orgName(supabase, organizationId) {
  const { data } = await supabase.from('organizations').select('name').eq('id', organizationId).maybeSingle()
  return data?.name ?? null
}

const ORG_ROUTE = '/org'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function requestOrigin() {
  const h = await headers()
  const host = h.get('x-forwarded-host') || h.get('host')
  const proto = h.get('x-forwarded-proto') || 'https'
  return host ? `${proto}://${host}` : ''
}

export async function createOrganizationAction(formData) {
  const supabase = await createClient()
  await requireUser(supabase)

  const name = cleanText(formData.get('name'))
  const description = cleanText(formData.get('description'))
  const country = cleanText(formData.get('country')) || null
  const phone = cleanText(formData.get('phone')) || null

  if (!name || !description) {
    redirect(`${ORG_ROUTE}?error=missing_required`)
  }

  // The RPC also adds the owner's membership row, which every app reads their role from, and the organization's address.
  const { data, error } = await supabase.rpc('create_organization', { p_name: name, p_description: description })
  const organizationId = (Array.isArray(data) ? data[0] : data)?.id

  if (error || !organizationId) {
    redirect(`${ORG_ROUTE}?error=${encodeURIComponent(error?.message || 'Could not create the organization.')}`)
  }

  if (country || phone) {
    const { error: detailsError } = await supabase.from('organizations').update({ country, phone }).eq('id', organizationId)
    if (detailsError) console.error('[org.create] details', detailsError.message)
  }

  revalidatePath(ORG_ROUTE)
  redirect(`${ORG_ROUTE}?created=1`)
}

// Saves the organization's profile. RLS lets only the owner update the row, so no row back means no permission.
export async function updateOrganizationAction({ organizationId, name, description, country, phone } = {}) {
  const supabase = await createClient()
  await requireUser(supabase, '/login?next=org')
  const orgId = cleanText(organizationId)
  const nextName = cleanText(name).slice(0, 120)
  if (!orgId) return { ok: false, error: 'Missing organization.' }
  if (!nextName) return { ok: false, error: 'Enter a name for the organization.' }

  const { data, error } = await supabase
    .from('organizations')
    .update({
      name: nextName,
      description: cleanText(description).slice(0, 1000),
      country: cleanText(country).slice(0, 80) || null,
      phone: cleanText(phone).slice(0, 40) || null,
    })
    .eq('id', orgId)
    .is('deleted_at', null)
    .select('id, name, description, country, phone')
    .maybeSingle()

  if (error) {
    console.error('[org.update]', error.message)
    return { ok: false, error: 'Could not save the organization. Try again.' }
  }
  if (!data) return { ok: false, error: 'Only the owner can change these settings.' }

  revalidatePath(ORG_ROUTE)
  revalidatePath(`${ORG_ROUTE}/${orgId}`)
  return { ok: true, organization: data }
}

// The proxy remembers that someone has an organization; forget it when that may have changed.
async function forgetHasOrganization() {
  const cookieStore = await cookies()
  cookieStore.set('geiger_has_org', '', { path: '/', maxAge: 0 })
}

// Each ownership RPC answers with a status word; anything but the success word maps to a message here.
async function runOwnershipRpc(fn, args, success, messages) {
  const supabase = await createClient()
  const user = await requireUser(supabase, '/login?next=org')
  if (!args.p_org) return { ok: false, error: 'Missing organization.' }

  const { data, error } = await supabase.rpc(fn, args)
  if (error) {
    console.error(`[org.${fn}]`, error.message)
    return { ok: false, error: 'Something went wrong. Nothing was changed.' }
  }
  if (data !== success) return { ok: false, error: messages[data] || 'Something went wrong. Nothing was changed.' }
  revalidatePath(ORG_ROUTE)
  return { ok: true, supabase, user }
}

export async function transferOwnershipAction({ organizationId, userId } = {}) {
  const orgId = cleanText(organizationId)
  const nextOwner = cleanText(userId)
  if (!nextOwner) return { ok: false, error: 'Choose a member.' }

  const result = await runOwnershipRpc('transfer_organization_ownership', { p_org: orgId, p_to: nextOwner }, 'transferred', {
    forbidden: 'Only the owner can transfer the organization.',
    already_owner: 'You already own this organization.',
    not_a_member: "That person isn't a member of this organization any more.",
  })
  if (!result.ok) return result

  notifyRoleChanged({
    actorId: result.user.id,
    organizationId: orgId,
    orgName: await orgName(result.supabase, orgId),
    userId: nextOwner,
    role: 'Owner',
  })
  return { ok: true }
}

export async function leaveOrganizationAction(organizationId) {
  const result = await runOwnershipRpc('leave_organization', { p_org: cleanText(organizationId) }, 'left', {
    owner: 'You own this organization. Transfer it to another member, or delete it.',
    not_a_member: "You aren't a member of this organization.",
  })
  if (!result.ok) return result
  await forgetHasOrganization()
  return { ok: true }
}

export async function deleteOrganizationAction({ organizationId, name } = {}) {
  const result = await runOwnershipRpc(
    'delete_organization',
    { p_org: cleanText(organizationId), p_name: cleanText(name) },
    'deleted',
    {
      forbidden: 'Only the owner can delete the organization.',
      name_mismatch: "The name doesn't match.",
      has_projects: 'This organization still has projects. Delete them first.',
    },
  )
  if (!result.ok) return result
  await forgetHasOrganization()
  return { ok: true }
}

export async function updateOrgAvatarAction(formData) {
  const supabase = await createClient()
  const user = await requireUser(supabase)

  const orgId = String(formData.get('organization_id') || '').trim()
  const file = formData.get('avatar')

  if (!orgId || !file || file.size === 0) {
    return { ok: false, error: 'Missing file or organization.' }
  }
  if (file.size > 2 * 1024 * 1024) {
    return { ok: false, error: 'File must be under 2 MB.' }
  }

  const { data: org } = await supabase
    .from('organizations')
    .select('id, owner, created_by')
    .eq('id', orgId)
    .single()

  if (!org || (org.owner !== user.id && org.created_by !== user.id)) {
    return { ok: false, error: 'You do not have permission to update this organization.' }
  }

  const admin = createAdminClient()
  if (!admin) return { ok: false, error: 'Storage is not configured.' }

  // Create bucket if it doesn't exist (public so URLs are directly linkable).
  await admin.storage.createBucket('organizations', { public: true }).catch(() => {})

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const path = `${orgId}/avatar.${ext}`
  const bytes = await file.arrayBuffer()

  const { error: uploadError } = await admin.storage
    .from('organizations')
    .upload(path, bytes, { contentType: file.type, upsert: true })

  if (uploadError) return { ok: false, error: uploadError.message }

  const { data: { publicUrl } } = admin.storage.from('organizations').getPublicUrl(path)

  const { error: updateError } = await supabase
    .from('organizations')
    .update({ avatar_url: publicUrl })
    .eq('id', orgId)

  if (updateError) return { ok: false, error: updateError.message }

  revalidatePath('/org')
  return { ok: true, url: publicUrl }
}

// Asks to join by ID or slug; the owner approves it from Members settings. Returns a result for the dialog's toasts.
export async function requestToJoinOrganizationAction({ query, message } = {}) {
  const supabase = await createClient()
  const user = await requireUser(supabase, '/login?next=org')
  const result = await requestToJoin(supabase, user, { query, message })
  if (result.ok) revalidatePath(ORG_ROUTE)
  return result
}

// --- Members -----------------------------------------------------------------
// The member directory is read through the organization_members RPC (members
// reference auth.users, unreadable via the anon client). Management goes through
// SECURITY DEFINER RPCs gated on `members.manage`; each returns a plain result
// object so the client owns toasts + optimistic state.

export async function listOrgMembersAction(organizationId) {
  const supabase = await createClient()
  await requireUser(supabase, '/login?next=org')
  const orgId = cleanText(organizationId)
  if (!orgId) return { ok: false, error: 'Missing organization.' }

  const [{ data: members, error: membersError }, { data: invites }, requests] = await Promise.all([
    supabase.rpc('organization_members', { p_org: orgId }),
    supabase
      .from('organization_invites')
      .select('id, email, role, created_at')
      .eq('organization_id', orgId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
    listPendingJoinRequests(supabase, orgId),
  ])

  if (membersError) return { ok: false, error: membersError.message }

  return {
    ok: true,
    members: (members || []).map((m) => ({
      userId: m.user_id,
      email: m.email || '',
      name: m.name || '',
      avatarUrl: m.avatar_url || '',
      role: m.member_role || '',
      isOwner: Boolean(m.is_owner),
      isCreator: Boolean(m.is_creator),
      joinedAt: m.joined_at || null,
    })),
    invites: (invites || []).map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      createdAt: i.created_at,
    })),
    requests,
  }
}

// Approve or decline a join request through its SECURITY DEFINER RPC, which checks the caller holds members.add.
async function decideJoinRequest({ requestId }, approve) {
  const supabase = await createClient()
  const user = await requireUser(supabase, '/login?next=org')
  const id = cleanText(requestId)
  if (!id) return { ok: false, error: 'Missing request.' }

  const { data, error } = await supabase.rpc(approve ? 'approve_join_request' : 'decline_join_request', {
    p_request: id,
  })
  if (error) {
    return {
      ok: false,
      error: error.code === '42501' ? "You can't decide requests for this organization." : error.message,
    }
  }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { ok: false, error: 'This request is no longer pending.' }

  notifyJoinDecided({
    actorId: user.id,
    organizationId: row.organization_id,
    orgName: row.org_name,
    userId: row.user_id,
    approved: approve,
  })
  revalidatePath(ORG_ROUTE)
  return { ok: true }
}

export async function approveJoinRequestAction(input) {
  return decideJoinRequest(input || {}, true)
}

export async function declineJoinRequestAction(input) {
  return decideJoinRequest(input || {}, false)
}

export async function inviteOrgMembersAction({ organizationId, organizationName, emails, role = 'User' }) {
  const supabase = await createClient()
  const user = await requireUser(supabase, '/login?next=org')
  const orgId = cleanText(organizationId)
  const list = Array.from(
    new Set(
      (Array.isArray(emails) ? emails : [emails])
        .map((e) => cleanText(e).toLowerCase())
        .filter((e) => EMAIL_RE.test(e)),
    ),
  )
  if (!orgId) return { ok: false, error: 'Missing organization.' }
  if (list.length === 0) return { ok: false, error: 'Enter at least one valid email address.' }

  const { data, error } = await supabase.rpc('invite_to_organization', {
    p_org: orgId,
    p_emails: list,
    p_role: role,
  })
  if (error) {
    if (error.code === '42501') return { ok: false, error: "You can't invite people with that role here." }
    console.error('[org.invite]', error.message)
    return { ok: false, error: 'Could not create the invite. Try again.' }
  }

  const origin = await requestOrigin()
  const inviterName =
    cleanText(user.user_metadata?.full_name || user.user_metadata?.name) || user.email || 'A teammate'

  let sent = 0
  for (const row of data || []) {
    const result = await sendTemplateEmail({
      key: 'org.invite',
      to: row.email,
      project: 'geiger-dash',
      data: {
        inviterName,
        orgName: cleanText(organizationName) || 'your organization',
        role,
        acceptUrl: `${origin}/invite/${row.token}`,
      },
    })
    if (result?.ok) sent += 1
  }

  revalidatePath(ORG_ROUTE)
  return { ok: true, sent, invited: (data || []).map((r) => r.email) }
}

export async function setOrgMemberRoleAction({ organizationId, userId, role }) {
  const supabase = await createClient()
  const user = await requireUser(supabase, '/login?next=org')
  const orgId = cleanText(organizationId)
  const uid = cleanText(userId)
  const nextRole = cleanText(role)
  if (!orgId || !uid || !nextRole) return { ok: false, error: 'Missing role.' }

  const { data, error } = await supabase.rpc('set_organization_member_role', {
    p_org: orgId,
    p_user: uid,
    p_role: nextRole,
  })
  if (error) return { ok: false, error: error.message }
  if (!data) return { ok: false, error: "You can't change this member's role." }

  notifyRoleChanged({ actorId: user.id, organizationId: orgId, orgName: await orgName(supabase, orgId), userId: uid, role: nextRole })
  revalidatePath(ORG_ROUTE)
  return { ok: true }
}

export async function removeOrgMemberAction({ organizationId, userId }) {
  const supabase = await createClient()
  const user = await requireUser(supabase, '/login?next=org')
  const orgId = cleanText(organizationId)
  const uid = cleanText(userId)
  if (!orgId || !uid) return { ok: false, error: 'Missing member.' }

  const name = await orgName(supabase, orgId)
  const { data, error } = await supabase.rpc('remove_organization_member', {
    p_org: orgId,
    p_user: uid,
  })
  if (error) return { ok: false, error: error.message }
  if (!data) return { ok: false, error: "You can't remove this member." }

  // Self-removal ("leave") needs no notice; others get one via the service role.
  if (uid !== user.id) notifyMemberRemoved({ actorId: user.id, organizationId: orgId, orgName: name, userId: uid })
  revalidatePath(ORG_ROUTE)
  return { ok: true }
}

export async function revokeOrgInviteAction({ organizationId, inviteId }) {
  const supabase = await createClient()
  await requireUser(supabase, '/login?next=org')
  const orgId = cleanText(organizationId)
  const id = cleanText(inviteId)
  if (!orgId || !id) return { ok: false, error: 'Missing invite.' }

  // RLS: revoking needs members.add, and an Admin's invite needs the owner. No row back means it wasn't revoked.
  const { data, error } = await supabase
    .from('organization_invites')
    .update({ status: 'revoked' })
    .eq('id', id)
    .eq('organization_id', orgId)
    .select('id')
  if (error) {
    console.error('[org.revoke_invite]', error.message)
    return { ok: false, error: 'Could not revoke the invite.' }
  }
  if (!data?.length) return { ok: false, error: "This invite can't be revoked. It may already have been used." }

  revalidatePath(ORG_ROUTE)
  return { ok: true }
}
