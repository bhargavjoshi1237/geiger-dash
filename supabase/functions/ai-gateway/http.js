// Errors and headers shared by every answer the gateway gives.

export class GatewayError extends Error {
  constructor(code, status, message, details = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

// Code -> [HTTP status, what the person reads].
export const REFUSALS = {
  bad_request: [400, "That message couldn't be sent. Check it and try again."],
  signed_out: [401, "Sign in again to keep going."],
  session_invalid: [401, "This chat has closed. Open it again to keep going."],
  session_expired: [401, "This chat timed out. Open it again to keep going."],
  no_credits: [402, "There aren't enough AI credits for the next step."],
  not_allowed: [403, "You no longer have access to this organization."],
  duplicate: [409, "This step was already sent."],
  busy: [409, "The last step is still running. Try again in a moment."],
  confirm_spend: [409, "This request has used a lot of credits. Keep going?"],
  too_many_steps: [409, "This request took too many steps. Send a message to say what to do next."],
  nothing_to_answer: [409, "There was nothing waiting for that answer."],
  nothing_to_continue: [409, "There is nothing left to continue. Send a message instead."],
  // Only the gateway hears this one, and answers it by summing up the chat.
  compact_first: [409, "This chat has to be summed up first."],
  nothing_to_compact: [409, "There is nothing to sum up yet."],
  conversation_full: [409, "This chat is full. A new one picks up from the event as it is now."],
  not_configured: [503, "AI isn't set up yet."],
  cannot_read_files: [409, "This model can't look at that kind of file. Pick another model or leave the file out."],
  bad_file: [422, "That file can't be opened. It may be damaged or locked with a password, so try another copy."],
  file_too_long: [413, "That file is too long for one chat. Attach only the pages that matter."],
  files_too_long: [413, "Those files are too long to send together. Send fewer at a time, or only the pages that matter."],
  file_gone: [410, "One of the files isn't there any more. Attach it again."],
  too_many_files: [429, "There are too many files waiting to be sent. Send some of them first."],
  unavailable: [503, "AI isn't available right now. Try again in a minute."],
};

export function refusal(code, details = {}) {
  const [status, message] = REFUSALS[code] ?? REFUSALS.unavailable;
  return new GatewayError(REFUSALS[code] ? code : "unavailable", status, message, details);
}

// Every request carries its own sign-in token and no cookies, so any origin may ask; the token decides.
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-ai-session",
  "Access-Control-Max-Age": "86400",
};

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

export function errorBody(error) {
  if (error instanceof GatewayError) return { error: error.code, message: error.message, ...error.details };
  return { error: "unavailable", message: REFUSALS.unavailable[1] };
}
