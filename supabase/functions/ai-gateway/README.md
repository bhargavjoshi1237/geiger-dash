# ai-gateway

The one place that calls an AI provider for the whole suite. It checks who is asking, reserves the organization's credits, streams the reply and charges what was used.

## Set up

1. Add the credits tables: `npm run db:push` (migration `20261230100000_ai_credits`).
2. Add at least one key: `supabase secrets set AI_KEY_ANTHROPIC=...` or `AI_KEY_DEEPSEEK=...`. A model is offered as soon as its key is there.
3. Deploy: `supabase link` once, then `npm run functions:deploy`.

`AI_STEP_SECONDS` is optional. It defaults to 140, because Supabase Free ends a function at 150 seconds. On Pro it can go to 380.

Prices, models and limits are rows in `ai.models`. A new key's name must start with `AI_KEY_`.

## Talking to it

An app server opens a session with `ai_open_session`, after checking the person may edit the thing they are working on. It saves the instructions and tools; the browser never sends them.

A file to read goes in the `ai-material` bucket under `<session id>/<file>`, where the name holds only letters, digits, `.`, `_` and `-`. Before an app server hands out that upload link, it asks `ai_session_owner` whether the session is this person's.

The browser then sends one step at a time:

```
POST /functions/v1/ai-gateway
Authorization: Bearer <the person's sign-in token>
x-ai-session: <the session token>

{ "request_id": "<uuid>", "kind": "message", "text": "..." }
{ "request_id": "<uuid>", "kind": "results", "results": [{ "id": "...", "content": "...", "is_error": false }], "confirm": false }
{ "request_id": "<uuid>", "kind": "continue" }
{ "request_id": "<uuid>", "kind": "read", "file": { "path": "<session id>/<file>", "type": "application/pdf" } }
```

The answer is an event stream of `start`, `thinking`, `text`, `tool_start`, `read`, then `done` or `error`. `done` carries the tool calls to run, what the step cost and the balance. Run tools only when `stop` is `tool_use`.

After an `error`, nothing was charged and the message is already saved, so send `continue`.

When the page stops or closes, nothing more is sent to it, but the gateway keeps reading the provider for up to 3 more seconds. A reply that finishes in that time is saved and charged in full. After that the reply is cut, as it is at once when the time limit is reached: its words are saved, half-made changes are dropped, and the charge is the tokens the provider had counted, or an estimate if it only counts at the end, plus the words written. A step sent during those seconds is refused as `busy`, so send it again a moment later.

A `done` with `stop: "stopped"` means the reply was cut, by the time limit, by the provider failing partway through, or because it couldn't be saved. It never has calls to run, and `charged` says what it cost. Send `continue`; if that is refused with `nothing_to_continue`, the words were saved, so send a message instead.

`confirm_spend` means the request passed 25 credits: ask the person, then send the same step with `confirm: true`.

## Test

`npm run test:functions` needs Deno. It runs the real migration on an in-memory Postgres and pretend providers on localhost.
