// Why an invite link couldn't be used, keyed by the ?error= code that app/invite/[token]/route.js and the proxy send.
const INVITE_ERRORS = new Map([
  ['invite_invalid', 'That invite link is no longer valid. Ask for a new one.'],
  [
    'invite_email_mismatch',
    'That invite was sent to a different email address. Sign in with that address and open the invite link again, or ask for an invite to this one.',
  ],
])

// The message for an invite error code, or '' when the code is about something else.
export function inviteErrorText(code) {
  return INVITE_ERRORS.get(code) || ''
}
