// Organization member roles (organization_users.role). Owner is never assigned here: it moves through a transfer.
export const MEMBER_ROLES = ['Manager', 'User', 'Leader', 'Technical Officer', 'Financial Officer']

// Only the owner can make someone an Admin.
export function assignableRoles(viewerRole) {
  return isOwnerRole(viewerRole) ? ['Admin', ...MEMBER_ROLES] : MEMBER_ROLES
}

// The viewer's role: the owner columns first, then their membership row.
export function viewerRoleFor(organization, userId, memberRole) {
  if (!organization || !userId) return ''
  if (organization.owner === userId) return 'Owner'
  if (organization.created_by === userId) return 'Creator'
  return memberRole && memberRole !== 'Owner' ? memberRole : 'User'
}

// The creator holds the same rights as the owner until ownership is transferred.
export function isOwnerRole(role) {
  return role === 'Owner' || role === 'Creator'
}

// Admins manage people; settings, billing and ownership stay with the owner.
export function canManageMembers(role) {
  return isOwnerRole(role) || role === 'Admin'
}

// Whether the viewer may change or remove this member; the database applies the same rule.
export function canManageMember(viewerRole, member) {
  if (!canManageMembers(viewerRole) || member.isOwner || member.isCreator) return false
  return isOwnerRole(viewerRole) || !['Owner', 'Admin'].includes(member.role)
}

// The text someone types to confirm deleting an organization.
export function organizationDisplayName(name) {
  return String(name || '').trim() || 'Untitled organization'
}
