import test from 'node:test'
import assert from 'node:assert/strict'
import { isDomainVerified } from './domain-verification.js'
import { domainRecord } from './email-policy.js'

const TOKEN = 'a1b2c3'

function dns(records) {
  return async (name) => {
    if (!records[name]) throw Object.assign(new Error('not found'), { code: 'ENOTFOUND' })
    return records[name]
  }
}

test('passes when the domain carries the org token', async () => {
  const resolve = dns({ '_geiger-sso.acme.com': [['v=other'], ['geiger-sso=a1b2c3']] })
  assert.equal(await isDomainVerified('acme.com', TOKEN, resolve), true)
})

test('joins a value DNS split into chunks', async () => {
  const resolve = dns({ '_geiger-sso.acme.com': [['geiger-sso=', 'a1b2c3']] })
  assert.equal(await isDomainVerified('acme.com', TOKEN, resolve), true)
})

test('fails without a record, or with another org token', async () => {
  assert.equal(await isDomainVerified('gmail.com', TOKEN, dns({})), false)
  const resolve = dns({ '_geiger-sso.acme.com': [['geiger-sso=someone-else']] })
  assert.equal(await isDomainVerified('acme.com', TOKEN, resolve), false)
})

test('fails when the token or domain is missing', async () => {
  const resolve = dns({ '_geiger-sso.acme.com': [['geiger-sso=']] })
  assert.equal(await isDomainVerified('acme.com', '', resolve), false)
  assert.equal(await isDomainVerified('', TOKEN, resolve), false)
})

test('the record shown to the owner is the one checked', () => {
  assert.deepEqual(domainRecord('acme.com', TOKEN), { name: '_geiger-sso.acme.com', value: 'geiger-sso=a1b2c3' })
})
