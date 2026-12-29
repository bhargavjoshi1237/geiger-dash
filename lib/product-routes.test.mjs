import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveAppReturn, resolveLoginRedirectPath } from './product-routes.mjs'

test('a product name or org returns to that landing', () => {
  assert.equal(resolveLoginRedirectPath('notes'), '/notes')
  assert.equal(resolveLoginRedirectPath('org'), '/org')
})

test('a page on this site is kept, with its query and hash', () => {
  assert.equal(resolveLoginRedirectPath('/pricing'), '/pricing')
  assert.equal(resolveLoginRedirectPath('/pricing?plan=basic&billing=monthly'), '/pricing?plan=basic&billing=monthly')
  assert.equal(resolveLoginRedirectPath('/help/workspace#members'), '/help/workspace#members')
  assert.equal(resolveLoginRedirectPath('/oauth/consent?authorization_id=abc_1'), '/oauth/consent?authorization_id=abc_1')
  const handoff = `/events/desktop/handoff?state=${'a'.repeat(40)}`
  assert.equal(resolveLoginRedirectPath(handoff), handoff)
})

test('anything that could leave the site falls back to the home page', () => {
  for (const next of [
    '//evil.example',
    '///evil.example',
    '/.//evil.example',
    '/x/..//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    'https://evil.example',
    'javascript:alert(1)',
    'evil.example',
  ]) {
    assert.equal(resolveLoginRedirectPath(next), '/', next)
  }
})

test('sign-in pages and API routes are never a destination', () => {
  for (const next of ['/login', '/login?next=/login', '/signup', '/forgot-password', '/x/../login', '/api/me', '/auth/callback']) {
    assert.equal(resolveLoginRedirectPath(next), '/', next)
  }
  assert.equal(resolveLoginRedirectPath('/apis-guide'), '/apis-guide')
})

test('missing or repeated values fall back to the home page', () => {
  assert.equal(resolveLoginRedirectPath(undefined), '/')
  assert.equal(resolveLoginRedirectPath(''), '/')
  assert.equal(resolveLoginRedirectPath(['/pricing', '/billing']), '/')
})

test('a purchase returns to the page of the app it started from', () => {
  assert.deepEqual(resolveAppReturn('/events'), { appId: 'events', path: '/events' })
  assert.deepEqual(resolveAppReturn('/events/project/p1?event=e1&ai=open#chat'), { appId: 'events', path: '/events/project/p1?event=e1&ai=open#chat' })
  assert.deepEqual(resolveAppReturn('/notes/x/../y'), { appId: 'notes', path: '/notes/y' })
})

test('a purchase never returns outside the apps', () => {
  for (const value of [
    'https://evil.example/events',
    'https://geiger.studio/events',
    '//evil.example/events',
    '/\\evil.example/events',
    '/events/..//evil.example',
    '/events/%2e%2e//evil.example',
    '/events/../login',
    '/events/%2e%2e/admin',
    '/events\n//evil.example',
    '/events@evil.example',
    '/eventsx/a',
    '/events/api/auth/callback?next=//evil.example',
    '/api/me',
    '/org/o1',
    '/pricing',
    '/',
    'events',
    '',
    undefined,
    null,
    ['/events', '/notes'],
    `/events/${'a'.repeat(1000)}`,
  ]) {
    assert.equal(resolveAppReturn(value), null, String(value))
  }
})
