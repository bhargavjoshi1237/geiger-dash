import test from 'node:test'
import assert from 'node:assert/strict'
import { isLiveSite, isPublicSite, isRecordedPage } from './public-site.js'

test('marketing and sign-up pages are recorded', () => {
  for (const path of ['/', '/pricing', '/apps/events', '/signup', '/tools', '/tools/ticket-fee-calculator']) {
    assert.equal(isRecordedPage('geiger.studio', path), true, path)
  }
})

test('the signed-in app, token links and org subdomains are never recorded', () => {
  for (const path of ['/org', '/org/abc', '/admin/pricing', '/studio', '/invite/token', '/reset-password', '/oauth/consent', '/billing']) {
    assert.equal(isRecordedPage('geiger.studio', path), false, path)
  }
  assert.equal(isRecordedPage('acme.geiger.studio', '/'), false)
})

test('image tools are public but not recorded, because they show the visitor’s own files', () => {
  assert.equal(isPublicSite('geiger.studio', '/tools/image-crop'), true)
  assert.equal(isRecordedPage('geiger.studio', '/tools/image-crop'), false)
})

test('development hosts are not the live site', () => {
  for (const host of ['geiger.studio', 'www.geiger.studio', 'acme.geiger.studio']) assert.equal(isLiveSite(host), true, host)
  for (const host of ['localhost', '127.0.0.1', '192.168.1.20', 'geiger-dash-git-x.vercel.app', 'notgeiger.studio', '']) {
    assert.equal(isLiveSite(host), false, host)
  }
})
