import test from 'node:test'
import assert from 'node:assert/strict'
import { readVisitorLocation } from './visitor-location.mjs'

const read = (headers) => readVisitorLocation(new Headers(headers))

test('behind Cloudflare the visitor country wins over the Cloudflare server country', () => {
  assert.deepEqual(read({ 'cf-ray': 'a-SIN', 'cf-ipcountry': 'IN', 'x-vercel-ip-country': 'SG' }), { country: 'IN' })
})

test('the Cloudflare server region is never paired with the visitor country', () => {
  const headers = { 'cf-ray': 'a-DFW', 'cf-ipcountry': 'US', 'x-vercel-ip-country': 'US', 'x-vercel-ip-country-region': 'TX' }
  assert.deepEqual(read(headers), { country: 'US' })
  assert.deepEqual(read({ ...headers, 'cf-region-code': 'CA' }), { country: 'US', region: 'CA' })
})

test('an unknown location stays empty so the visitor is asked first', () => {
  assert.deepEqual(read({}), {})
  assert.deepEqual(read({ 'cf-ray': 'a-SIN', 'x-vercel-ip-country': 'SG' }), {})
  for (const code of ['XX', 'T1']) assert.deepEqual(read({ 'cf-ray': 'a-SIN', 'cf-ipcountry': code }), {})
})

test('without Cloudflare the Vercel headers are used', () => {
  assert.deepEqual(read({ 'x-vercel-ip-country': 'US', 'x-vercel-ip-country-region': 'TX' }), { country: 'US', region: 'TX' })
})
