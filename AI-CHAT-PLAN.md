# Plan: an AI model in the chat

Status: **waiting for confirmation of the AI model.** Nothing below is built. The chat works today without a model,
and keeps working the same way until a model is confirmed and this plan is carried out.

Written 2026-12-14 from the code as it is today: backend `~/Desktop/KG-Report-BE`, frontend `Report-FE/frontend`.

## How the chat works today

One message to `POST /chats/{id}/messages` goes through `app/chat.py` `make()` in a thread:

1. **Read the request** (`app/parse.py`, no AI): the words are matched against Data360's lists of economies and
   indicators, and the years are read from the text. Anything missing gives a fixed question (`QUESTIONS`).
2. **Fetch the numbers** (`app/data_query.py` → `app/data360.py`): Data360 is an MCP server. The backend calls its tools
   in a fixed order: `data360_find_codelist_value`, `data360_search_indicators`, `data360_get_data`,
   `data360_get_metadata` and others.
3. **Make the reply** (`app/chat.py`): `widgets_for()` builds a bar chart, key figures and a table for each indicator,
   and checks each number against its Data360 claim (`verifier.check`). `sentence()` fills in a template.
4. **Stream it** (`app/api/chats.py` `stream()`): the finished text is sent as `token` events, then `question`, `quotes`,
   `widgets` and `done`. The message is saved with `agent` (`data-assistant` or `document-synthesis`) and
   `model: "rules"`.

The model connection already exists for reports (`app/model.py` `ask()`, used by `writer.py`, `suggest.py` and
`assist.py`), but the chat never calls it.

## What changes with a model

The model takes over steps 1 and 3's words. **Step 2 and the widgets stay in code:** the model never writes a number
that is shown. Every figure still comes from Data360 and is still checked against its claim, so the ticks mean the
same thing as today.

| Part | Today | With the model |
|---|---|---|
| Reading the request and follow-ups | Word matching in `parse.py` | The model reads the whole conversation |
| Choosing Data360 lookups | Fixed order in code | The model calls the Data360 tools it needs |
| Numbers and widgets | `data_query` + `widgets_for` + `verifier` | Unchanged: built from the fields the model settles on |
| The reply's words | Template (`sentence()`) | The model writes them; numbers in them are checked |
| Missing information | Fixed question | The model asks, in the same `question` shape |
| No model, model down, or AI stopped | — | Falls back to today's rules, as reports already do |

## Backend structure (KG-Report-BE)

### 1. `app/model.py`: a call with tools

Add `talk(messages: list[dict], tools: list[dict]) -> dict` beside `ask()`. Same address, key headers, timeout,
`used` ledger and `Failure("model-unavailable")`. It sends `tools` and returns the model's message, which holds
either `tool_calls` or the final `content`. `ask()` stays as it is for reports.

### 2. `app/chat_tools.py` (new): the tools the model may use

Each tool is a thin wrapper around code that exists today, with a JSON schema for the model:

| Tool | Wraps | Returns to the model |
|---|---|---|
| `find_economies(text)` | `data360.economies()` | codes and names |
| `find_indicators(text, economy?, from?, to?)` | `data360.indicators()` | ids, names, databases, years |
| `describe_indicator(database, id)` | `data360.metadata()` | definition, unit, source |
| `get_data(indicators, economies, from, to)` | `data_query.query()` | the values and the `query_id` |
| `search_document(query)` | `documents.search()` (only when a document is attached) | quotes |

The Data360 calls go through `data360.call()`, so the saved replies, the logging and the error handling stay the same.

### 3. `app/chat_agent.py` (new): the loop

`reply(history, document, report_context, owner) -> dict`:

- A system prompt: answer from Data360 only, never state a number that `get_data` did not return, ask one question
  when the economies, indicators or years are unclear, and say what could not be found.
- Loop: `model.talk()` → run the tools it asks for → send back the results. Stop after a set number of rounds
  (for example 6) and fall back to the rules if it has not finished.
- The final answer is a JSON object: `{"text", "request": {economies, indicators, period} | null, "question" | null}`.
  `request` has the same shape `parse.parse()` returns today, so `widgets_for()` takes it without changes.

### 4. `app/chat.py`: choosing the path

In `make()`, one switch near the top:

```text
if model.on() and settings.chat_model:   -> chat_agent.reply(...), on Failure fall back to the rules below
else                                      -> today's code, unchanged
```

`finish()` records `model: settings.model_name` instead of `"rules"` when the model answered. The text the model
wrote goes through a number check before it is saved: a figure in the text that is not one of the reply's claims is
removed or the reply falls back to the template sentence.

### 5. Settings and cost control

- `app/settings.py`: `chat_model: bool = False`, so the chat can be switched to the model separately from reports.
  `.env.example` documents `CHAT_MODEL=`.
- `app/usage.py`: add `chat` to `AI_WORK`. `POST /chats/{id}/messages` calls `usage.allow()` when the model is on,
  so the daily cap and the stop switch also cover the chat. `usage.record()` takes a job today; it needs a
  variant that records the calls of one chat message.

### 6. Tests (`tests/test_chats.py`)

The existing chat tests stay as they are and keep testing the rules path. New tests use a fake model service
that answers with set tool calls and texts:

- a request the rules miss ("another page comparing India and the USA") gives the right economies;
- a number the model invents in its text is not saved;
- the model down, a timeout, or too many rounds all give today's rules reply;
- the cap and the stop switch refuse a message when the model is on.

## Frontend (Report-FE)

**Nothing is needed for the first version.** The frontend already:

- streams `token` events as they come (`ChatEvent` in `services/types.ts`, `state/chat-store.ts`);
- shows the `question`, `quotes` and `widgets` events, whatever made them;
- shows the message's `agent` (`ChatThread.tsx`) and keeps its `model`.

Optional later, once a model is on:

- **Progress while the model works:** a new `step` event from the backend, such as "Searching Data360 for inflation",
  added to `ChatEvent` and shown in place of "Preparing a response…".
- **Errors:** messages for `ai-work-stopped` and `usage-cap-reached` in the chat, worded like those in the editor.
- **Which path answered:** a small label when `model` is not `"rules"`.

## Decisions needed before wiring

1. **Which model and service:** the address, the model name and the key. It must support tool calling in the
   chat completions API (Azure OpenAI does).
2. **What may be sent to it:** with the model on, the chat's text, Data360's replies and the quotes from attached
   documents go to the model service. Today the comments in `chat.py` and `parse.py` promise that nothing
   typed leaves the machine except the Data360 lookups; that promise changes.
3. **Cost:** whether the chat shares the daily token cap with reports, or has its own.
4. **Who builds it:** the backend changes are in `KG-Report-BE`, which the backend team owns.

## Turning it on, once built

1. Set `MODEL_URL`, `MODEL_NAME`, `MODEL_KEY` and `CHAT_MODEL=true` in `KG-Report-BE/.env.local` (or `.env.azure`).
2. Restart the backend. `run.py` prints "AI model: on: …" at start.
3. Send a follow-up in a chat and check the reply's `model` field is the model's name, not `rules`.
