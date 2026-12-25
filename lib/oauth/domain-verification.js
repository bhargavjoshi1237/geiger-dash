// Server-only DNS check that an org controls an email domain it wants its SSO provider to sign in.
import { Resolver } from 'node:dns/promises'
import { domainRecord } from './email-policy.js'

const resolver = new Resolver({ timeout: 3000, tries: 2 })

// `resolveTxt` is replaceable for tests. A missing record or a failed lookup both mean "not verified".
export async function isDomainVerified(domain, token, resolveTxt = (name) => resolver.resolveTxt(name)) {
  if (!domain || !token) return false
  const { name, value } = domainRecord(domain, token)
  try {
    const records = await resolveTxt(name)
    // Long TXT values arrive split into chunks.
    return records.some((chunks) => chunks.join('').trim() === value)
  } catch (e) {
    if (e?.code !== 'ENOTFOUND' && e?.code !== 'ENODATA') console.error('[oauth.isDomainVerified]', e?.code || e)
    return false
  }
}
