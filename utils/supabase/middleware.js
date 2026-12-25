import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { getUser } from '@/supabase/user/getUser'
import { loginNextRouteNames } from '@/lib/product-routes.mjs'
import { notifyMemberJoined } from '@/lib/notifications/send'
import { inviteErrorText } from '@/lib/org/invite-errors'

// Inner app routes that require a signed-in user *with* an organization. These
// are the product workspaces (which proxy through this project via next.config
// rewrites) plus the org dashboard. Public/marketing routes are not listed and
// pass through untouched. `docs` is excluded because it serves public docs.
const GATED_SEGMENTS = new Set(loginNextRouteNames)
GATED_SEGMENTS.delete('docs')

// Buyer-facing paths that live inside a gated product. Gating by path segment
// alone would bounce ticket buyers and portal members — who are not suite users
// and have no org — to the organiser login, so these are exempted before that
// check. Keep the list narrow: everything else under a gated segment stays gated.
const PUBLIC_PREFIXES = [
  '/events/login', // members sign-in + emailed set-password links
  '/events/members', // the members portal shell
  '/events/api/portal', // the members API (web portal + mobile app)
  '/events/e/', // public event page — where tickets are bought
  '/events/w/', // public event website
  '/events/r/', // public registration page
  '/events/api/checkout', // ticket checkout, verify and ticket email, called from the public event page
  '/events/api/e/', // event page access: password, invitation, guest registration and email sign-in
  '/events/api/visits', // counts visits to public event pages
  '/events/api/reports/', // report files linked from scheduled emails (signed link)
  '/events/api/stripe/webhook', // Stripe's signed server-to-server callback
  '/events/api/pay/webhook', // Stripe's signed callback for sales on organizations' own accounts
  '/events/display/', // venue display boards
  '/events/checkin/', // staff scanner, gated by the event's staff access code
  '/events/door/', // door sales, gated by a staff access code
  '/events/kiosk/', // self check-in kiosk, gated by a kiosk access code
  '/events/issue/', // merch and badge pickup desk, gated by a staff access code
  '/events/api/nfc/', // on-site NFC gateway (key-gated)
  '/events/rfp/', // venue proposal response page (token-gated)
  '/events/api/rfp/', // its API (token-gated)
  '/events/plan/', // shared floor plan links (token-gated)
  '/events/api/plan-share/', // their API (token-gated)
  '/events/api/venue-bookings/ics', // booking calendar files linked from emails (booking token)
  '/events/api/v1/', // public REST API (API-key auth)
  '/events/api/webhooks/dispatch', // webhook dispatcher cron (bearer CRON_SECRET)
  '/events/desktop', // desktop app sign-in, org picker and browser→app handoff (each checks the session itself)
  '/events/api/mcp', // MCP endpoint, must answer a 401 challenge rather than redirect to login
  '/events/.well-known/', // OAuth metadata MCP clients read before they have a token
  '/assets/d/', // public asset delivery — <img src> targets, never a suite user
  '/assets/g/', // published public gallery (own password/expiry gate)
  '/assets/s/', // shared asset and collection links (token)
  '/assets/c/', // public creator pages
  '/assets/r/', // public request forms
  '/assets/u/', // upload links for outside people
  '/assets/dyn/', // dynamic image links (token)
  '/assets/e/', // embedded files on customers' websites
  '/assets/v/', // video pages and their players
  '/assets/fan', // fan hub and password reset (own fan sign-in)
  '/assets/api/creator/', // the creator page's API
  '/assets/api/fans/auth', // fan sign-up, sign-in and sign-out
  '/assets/api/fans/account', // fan profile and password (fan session or reset token)
  '/assets/api/store/download/', // paid download links from order emails (token)
  '/assets/api/store/stripe/webhook', // Stripe's signed server-to-server callback
  '/assets/api/v1/', // public REST API (API-key auth)
  '/property/portal', // resident, owner and vendor portal (own email sign-in)
  '/property/api/portal/', // the portal's API
  '/property/api/payments/link/', // token-gated payment links from emails
  '/property/api/stripe/webhook', // Stripe's signed server-to-server callback
  '/property/api/messages/inbound', // inbound email webhook (bearer secret)
  '/property/api/messages/sms/inbound', // Twilio's signed callback for incoming texts
  '/property/api/messages/unsubscribe', // unsubscribe links in announcement emails (signed token)
  '/property/api/cron/', // scheduler endpoints (bearer CRON_SECRET)
  '/property/l/', // public leasing sites
  '/property/api/public/', // live vacancies feed for landlords' own websites
  '/forms/form/', // published forms and shared reports (own password, schedule and token checks)
  '/forms/embed.js', // embed script loaded by customers' websites
  '/forms/accessibility', // accessibility statement linked from every public form
  '/forms/api/public/', // form loading, answers and uploads from the public form page
  '/forms/api/v1/', // public REST API (API-key auth)
  '/forms/api/mcp', // MCP endpoint, must answer a 401 challenge rather than redirect to login
  '/forms/.well-known/', // OAuth metadata MCP clients read before they have a token
  '/forms/api/stripe/webhook', // Stripe's signed server-to-server callback
  '/forms/api/paypal/', // PayPal's return page and signed callback
  '/grey/widget.js', // chat widget script loaded by customers' websites
  '/grey/api/widget/', // the widget's API (allowed-origin list and widget key)
  '/grey/api/v1/', // public REST API (API-key auth)
  '/grey/api/mcp/', // MCP servers (API-key auth)
  '/comms/widget', // chat Messenger and its v1.js loader, embedded on customers' websites
  '/comms/api/widget/', // the Messenger's API (visitor session); the slash keeps /comms/api/widget-apps gated
  '/comms/help/', // public help centers and their customer portal
  '/comms/api/portal/', // the portal's API (own email sign-in)
  '/comms/rate/', // conversation rating links from emails (token)
  '/comms/api/rating/', // their API (token)
  '/comms/unsubscribe/', // unsubscribe page for campaign emails (signed token)
  '/comms/api/unsubscribe/', // one-click unsubscribe, called by mail apps (signed token)
  '/comms/api/email/inbound', // inbound email webhook (signature checked)
  '/comms/api/email/events', // delivery and bounce reports (bearer secret)
  '/comms/api/channels/webhook/', // WhatsApp, text and social callbacks (signature checked)
  '/comms/api/channels/media/', // attachments fetched by those providers (signed token)
  '/comms/api/v1/', // public REST API (API-key auth)
  '/flow/f/', // public forms
  '/flow/api/public/forms/', // answers from the public form page
  '/flow/api/v1/', // public REST API (API-key auth)
  '/content/c/', // published content pages
  '/content/api/content/', // published content delivery API and view counter
  '/content/api/decide', // picks published content for a visitor
  '/campaign/embed/', // form and popup script loaded by customers' websites
  '/campaign/sdk/', // tracking script loaded by customers' websites
  '/campaign/f/', // hosted signup forms
  '/campaign/s/', // hosted surveys
  '/campaign/p/', // landing pages
  '/campaign/bio/', // link-in-bio pages
  '/campaign/j/', // join links
  '/campaign/l/', // short links
  '/campaign/a/', // affiliate and referral links
  '/campaign/u/', // unsubscribe and preferences (signed token)
  '/campaign/api/t/', // open, click and view tracking (signed token)
  '/campaign/api/public/', // API behind forms, popups, surveys, web chat, push and unsubscribe
  '/campaign/api/webhooks/', // provider callbacks (signature checked)
  '/campaign/api/v1/', // public REST API (API-key auth)
  '/pods/portal/', // published developer portals (members-only ones check sign-in themselves)
]

// Signed links whose record id sits in the middle of the path, so a prefix would open the workspace API around them.
const PUBLIC_PATTERNS = [
  /^\/forms\/api\/responses\/[^/]+\/pdf$/, // response PDF sent to webhook receivers
  /^\/campaign\/api\/projects\/[^/]+\/creators\/outreach\/opt-out$/, // creator opt-out link in outreach emails
  /^\/campaign\/api\/projects\/[^/]+\/creators\/ugc\/rights$/, // creator content-rights reply link in emails
]

const HAS_ORG_COOKIE = 'geiger_has_org'

// Every product's bare "/<segment>" is its public marketing landing, not its
// workspace. Those rewrite out to the product deployments, so this proxy is the
// only gate in front of them — segment-level gating alone bounced signed-out
// visitors off /notes, /flow, /events... to the login page. Anything deeper
// (/notes/<uid>/home, /flow/project/x) is still the workspace and stays gated.
// `org` is the exception: it is the dashboard itself, public at no depth.
function isProductLanding(pathname) {
  const [, segment, ...rest] = pathname.split('/')
  if (!segment || segment === 'org') return false
  if (rest.some(Boolean)) return false
  return GATED_SEGMENTS.has(segment)
}

// Each product's /<segment>/playground (the whole live demo the landing showcases iframe) and /<segment>/playground/<component>
// (one piece of it, which Help Center sections iframe) run on in-memory data, so they're public. Anything deeper stays gated.
function isProductPlayground(pathname) {
  const [, segment, page, , ...rest] = pathname.split('/')
  return page === 'playground' && !rest.some(Boolean) && segment !== 'org' && GATED_SEGMENTS.has(segment)
}

function isPublicPath(pathname) {
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true
  if (PUBLIC_PATTERNS.some((pattern) => pattern.test(pathname))) return true
  return isProductLanding(pathname) || isProductPlayground(pathname)
}

// Paths this function would pass through untouched anyway: the marketing site,
// docs, product landings, and the buyer-facing paths inside gated products.
// Proxy runs ahead of the CDN, so building the Supabase client and calling
// getUser() for them puts a round-trip in front of every cacheable response and
// changes nothing. An invite still waiting to be accepted needs the full path.
function isPassThroughPath(pathname) {
  if (isPublicPath(pathname)) return true
  return !GATED_SEGMENTS.has(pathname.split('/')[1] || '')
}

function redirectWithCookies(url, base) {
  const res = NextResponse.redirect(url)
  base.cookies.getAll().forEach((cookie) => res.cookies.set(cookie))
  return res
}

export async function updateSession(request, requestHeaders) {
  // Forward any headers the outer middleware injected (e.g. x-geiger-subdomain)
  // to the downstream request while preserving Supabase's cookie refresh.
  const headers = requestHeaders || new Headers(request.headers)

  if (
    !request.cookies.get('pending_invite')?.value &&
    isPassThroughPath(request.nextUrl.pathname)
  ) {
    return NextResponse.next({ request: { headers } })
  }

  const syncCookieHeader = () => {
    headers.set(
      'cookie',
      request.cookies
        .getAll()
        .map((c) => `${c.name}=${c.value}`)
        .join('; '),
    )
  }

  let supabaseResponse = NextResponse.next({ request: { headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          syncCookieHeader()
          supabaseResponse = NextResponse.next({ request: { headers } })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, {
              ...options,
              domain: process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined,
              path: '/',
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
            })
          )
        },
      },
    }
  )

  const user = await getUser(supabase)

  // Accept an invite captured before the user had a session (set by the invite
  // accept route). Best-effort and cleared regardless so a bad token can't loop.
  // /invite/ links are left to that route, which handles its own token.
  const pendingInvite = request.cookies.get('pending_invite')?.value
  if (user && pendingInvite && !request.nextUrl.pathname.startsWith('/invite/')) {
    const { data: accepted, error: acceptError } = await supabase.rpc('accept_invite', { p_token: pendingInvite })
    const joined = Array.isArray(accepted) ? accepted[0] : accepted
    // Signed in as someone other than the person invited: say so, but only on a page load, where the message can be seen.
    const mismatch = acceptError?.message === 'invite_email_mismatch'
    const isPageLoad = request.method === 'GET' && (request.headers.get('sec-fetch-dest') || 'document') === 'document'
    if (!mismatch || isPageLoad) supabaseResponse.cookies.set('pending_invite', '', { path: '/', maxAge: 0 })
    if (joined) {
      notifyMemberJoined(supabase, { user, organizationId: joined.organization_id, orgName: joined.org_name })
      supabaseResponse.cookies.set(HAS_ORG_COOKIE, '1', {
        path: '/',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 7,
      })
    } else if (mismatch && isPageLoad) {
      const url = request.nextUrl.clone()
      url.pathname = '/org'
      url.search = '?error=invite_email_mismatch'
      return redirectWithCookies(url, supabaseResponse)
    }
  }

  const { pathname } = request.nextUrl
  if (isPublicPath(pathname)) {
    return supabaseResponse
  }

  const segment = pathname.split('/')[1] || ''
  if (!GATED_SEGMENTS.has(segment)) {
    return supabaseResponse
  }

  // Not signed in → send to login, remembering where they were headed.
  if (!user) {
    const url = request.nextUrl.clone()
    // A page load keeps its whole address; a background request only needs the product name.
    const isPage = request.method === 'GET' && !pathname.includes('/api/')
    const next = isPage ? `${pathname}${request.nextUrl.search}` : segment
    url.pathname = '/login'
    url.search = `?next=${encodeURIComponent(next)}`
    return redirectWithCookies(url, supabaseResponse)
  }

  // Signed in: confirm org membership. A short-lived cookie caches the answer so
  // we only hit the DB once per session instead of on every navigation. RLS is
  // the real security boundary; this cookie is only a routing optimization.
  if (request.cookies.get(HAS_ORG_COOKIE)?.value === '1') {
    return supabaseResponse
  }

  const { data: hasOrg, error } = await supabase.rpc('user_has_org')

  // Fail open on a transient RPC error: RLS is the real boundary, and bouncing a
  // genuine member to /onboarding here would loop. Only redirect when we know
  // for certain the user has no org.
  if (error) {
    return supabaseResponse
  }

  if (hasOrg) {
    supabaseResponse.cookies.set(HAS_ORG_COOKIE, '1', {
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
    })
    return supabaseResponse
  }

  const inviteError = request.nextUrl.searchParams.get('error')
  const url = request.nextUrl.clone()
  url.pathname = '/onboarding'
  url.search = inviteErrorText(inviteError) ? `?error=${inviteError}` : ''
  const res = redirectWithCookies(url, supabaseResponse)
  res.cookies.set(HAS_ORG_COOKIE, '', { path: '/', maxAge: 0 })
  return res
}
