import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assignableRoles, canManageMember, canManageMembers, organizationDisplayName, viewerRoleFor } from './roles.js'

const org = { owner: 'o', created_by: 'c' }

test('the owner columns win over the membership row', () => {
  assert.equal(viewerRoleFor(org, 'o', 'User'), 'Owner')
  assert.equal(viewerRoleFor(org, 'c', 'Admin'), 'Creator')
  assert.equal(viewerRoleFor(org, 'a', 'Admin'), 'Admin')
  assert.equal(viewerRoleFor(org, 'x', undefined), 'User')
})

test('an Owner row on someone who does not own the organization gives no owner rights', () => {
  assert.equal(viewerRoleFor(org, 'x', 'Owner'), 'User')
})

test('only the owner can hand out Admin, and nobody can hand out Owner', () => {
  assert.ok(assignableRoles('Owner').includes('Admin'))
  assert.ok(!assignableRoles('Admin').includes('Admin'))
  for (const role of ['Owner', 'Creator', 'Admin']) assert.ok(!assignableRoles(role).includes('Owner'))
})

test('admins manage people but not the owner or each other', () => {
  assert.equal(canManageMembers('Admin'), true)
  assert.equal(canManageMembers('Manager'), false)
  assert.equal(canManageMember('Admin', { role: 'User' }), true)
  assert.equal(canManageMember('Admin', { role: 'Admin' }), false)
  assert.equal(canManageMember('Admin', { role: 'User', isOwner: true }), false)
  assert.equal(canManageMember('Owner', { role: 'Admin' }), true)
  assert.equal(canManageMember('Owner', { role: 'Owner', isCreator: true }), false)
  assert.equal(canManageMember('User', { role: 'User' }), false)
})

test('an unnamed organization still has something to type', () => {
  assert.equal(organizationDisplayName('  Acme '), 'Acme')
  assert.equal(organizationDisplayName(null), 'Untitled organization')
})
