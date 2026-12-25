// Pure helpers for the cross-app email API: safe pass-through headers and Resend event mapping.

const ALLOWED_HEADERS = ['List-Unsubscribe', 'List-Unsubscribe-Post', 'In-Reply-To', 'References', 'Message-ID']
const CANONICAL = new Map(ALLOWED_HEADERS.map((name) => [name.toLowerCase(), name]))

// Only headers a product may set, with line breaks refused so a value can't add another header.
export function cleanEmailHeaders(headers) {
  const out = {}
  if (!headers || typeof headers !== 'object' || Array.isArray(headers)) return out
  for (const [key, value] of Object.entries(headers)) {
    const name = CANONICAL.get(String(key).toLowerCase())
    if (!name || typeof value !== 'string' || /[\r\n]/.test(value)) continue
    const trimmed = value.trim()
    if (trimmed && trimmed.length <= 2000) out[name] = trimmed
  }
  return out
}

// Calendar files a product may attach: { filename, content } with the content in base64.
export function cleanCalendarFiles(files) {
  if (!Array.isArray(files)) return []
  return files
    .filter((file) => /^[^\\/\r\n]{1,116}\.ics$/i.test(file?.filename ?? '') && typeof file.content === 'string' && file.content.length <= 1_000_000)
    .slice(0, 5)
    .map(({ filename, content }) => ({ filename, content, contentType: 'text/calendar; charset=utf-8' }))
}

const TYPES = {
  'email.delivered': 'delivered',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.delivery_delayed': 'delayed',
  'email.suppressed': 'bounced',
  'email.failed': 'bounced',
}

// Resend reports "Permanent", "Transient" or "Undetermined"; only a permanent bounce means the address is bad.
function bounceKind(event) {
  if (event.type === 'email.suppressed') return 'hard'
  if (event.type === 'email.failed') return 'soft'
  return /permanent|hard/i.test(event.data?.bounce?.type || '') ? 'hard' : 'soft'
}

// The event products receive, or null for one they don't need.
export function toProductEvent(event) {
  const type = TYPES[event?.type]
  const providerId = event?.data?.email_id
  if (!type || !providerId) return null
  const data = event.data
  return {
    type,
    providerId,
    to: Array.isArray(data.to) ? data.to[0] || null : data.to || null,
    at: event.created_at || data.created_at || null,
    bounceType: type === 'bounced' ? bounceKind(event) : null,
    reason: data.bounce?.message || data.failed?.reason || data.suppressed?.message || null,
  }
}
