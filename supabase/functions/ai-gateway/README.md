# ai-gateway

The one place that calls an AI provider for the whole suite. It checks who is asking, reserves the organization's credits, streams the reply and charges what was used.

## Set up

1. Add the tables: `npm run db:push` (migrations `20261230100000_ai_credits`, `20261230150000_ai_conversations` and `20261231100000_ai_chat_files`).
2. Add at least one key: `supabase secrets set AI_KEY_ANTHROPIC=...` or `AI_KEY_DEEPSEEK=...`. A model is offered as soon as its key is there.
3. Deploy: `supabase link` once, then `npm run functions:deploy`.

`AI_STEP_SECONDS` is optional. It defaults to 140, because Supabase Free ends a function at 150 seconds. On Pro it can go to 380.

Prices, models and limits are rows in `ai.models`. A new key's name must start with `AI_KEY_`.

## Talking to it

An app server opens a session with `ai_open_session`, after checking the person may edit the thing they are working on. It saves the instructions and tools; the browser never sends them.

A picture or PDF goes in the `ai-material` bucket under `<session id>/<file>`, where the name holds only letters, digits, `.`, `_` and `-`. Before an app server hands out that upload link, it asks `ai_session_owner` whether the session is this person's.

The browser then sends one step at a time:

```
POST /functions/v1/ai-gateway
Authorization: Bearer <the person's sign-in token>
x-ai-session: <the session token>

{ "request_id": "<uuid>", "kind": "attach", "file": { "path": "<session id>/<file>", "type": "image/png", "name": "poster.png" } }
{ "request_id": "<uuid>", "kind": "message", "text": "...", "files": ["<session id>/<file>"], "title": "<name for a new chat>" }
{ "request_id": "<uuid>", "kind": "results", "results": [{ "id": "...", "content": "...", "is_error": false }], "confirm": false }
{ "request_id": "<uuid>", "kind": "continue" }
{ "request_id": "<uuid>", "kind": "compact" }
{ "request_id": "<uuid>", "kind": "read", "file": { "path": "<session id>/<file>", "type": "application/pdf" } }
```

`attach` answers with `{ "ok": true }` or an error, and costs nothing. Everything else answers with an event stream of `start`, `thinking`, `text`, `tool_start`, `read`, then `done` or `error`. Text is sent on as the provider writes it. `done` carries the tool calls to run, what the step cost, the balance, where the reply is saved (`position`) and how full the chat is (`context`). Run tools only when `stop` is `tool_use`.

After an `error` that follows `start`, nothing was charged and the message is already saved, so send `continue`. After an `error` without a `start`, the message was not saved, so send the same step again.

When the page stops or closes, nothing more is sent to it, but the gateway keeps reading the provider for up to 3 more seconds. A reply that finishes in that time is saved and charged in full. After that the reply is cut, as it is at once when the time limit is reached: its words are saved, half-made changes are dropped, and the charge is the tokens the provider had counted, or an estimate if it only counts at the end, plus the words written. A step sent during those seconds is refused as `busy`, so send it again a moment later.

A `done` with `stop: "stopped"` means the reply was cut, by the time limit, by the provider failing partway through, or because it couldn't be saved. It never has calls to run, and `charged` says what it cost. Send `continue`; if that is refused with `nothing_to_continue`, the words were saved, so send a message instead.

`confirm_spend` means the request passed 25 credits: ask the person, then send the same step with `confirm: true`.

## Chats and their size

A person can have many chats about one thing. `ai_open_session` opens the one named by `session_id`, the latest with `resume`, or a new one. `ai_list_sessions` lists them, and `ai_manage_session` renames, pins, rates, copies and deletes. Chats nobody used for 90 days are deleted, unless they are pinned.

No Claude request goes over `ai.models.max_prompt_tokens`, which is 95,000: past 100,000 the small model costs five times as much. When the next step wouldn't fit, the stream starts with `compacting`, then `compacted` with the cost, and the step follows in the same stream. `kind: "compact"` does it on request.

The summary covers exactly the messages of the last answered request, so that request is still in the provider's cache and the reply after it keeps its reasoning. The messages stay saved; only what is sent gets shorter.

## Files

Pictures and PDFs go to the chat's own model as they are; nothing is turned into text first.

`attach` checks what the file really is, has the provider count it (free), gives it to the provider once and deletes our copy. The provider's id stays on the server and is saved with the message, so every later request sends the same thing and the cache and the model's reasoning stay valid. A provider without a file store gets a ten-minute link instead, and our copy stays.

A file costs the tokens the model reads: for Claude, a picture is its width times its height in 28-pixel squares, 4,784 at most, and a PDF page is up to about 4,500. Making a picture smaller before the upload saves credits; making the file lighter doesn't. One file may fill six tenths of a request, a message takes 5 files, and a chat is summed up before a request would carry more than 20.

A file that no chat holds is deleted at the provider a day after it came in, the next time anyone sends a message. When a key is replaced, take the new one from the same workspace, or chats that hold files stop working.

`kind: "read"` is the old way, which wrote a file out as text. It stays only until no live app sends it.

## Caching

Every Claude request has two cache marks, both for five minutes: after the instructions, which are the same for everyone, and after the last message, which moves along with the chat. To keep hits high, never put a date, a name or anything else that changes in the instructions or tools, and never edit a saved message. An app that changes its instructions passes a new `version`: the chat takes them over the next time it is opened, when its cache has usually run out anyway.

`ai.steps` has what each step read from and wrote to the cache.

## Test

`npm run test:functions` needs Deno. It runs the real migration on an in-memory Postgres and pretend providers on localhost.
