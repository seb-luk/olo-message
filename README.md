# olo-message

Messages and results as plain data. A message says how an operation went, in a form that a program can act on and a person can read: a phrase id, an HTTP status and a flavor. The app turns it into a localised rich text only when it sends it.

> [!NOTE]
> This repository is a public distribution mirror of `olo-message`. Core development takes place in a private monorepo; commits here correspond to tagged releases and verified syncs.

- **Messages are data:** created anywhere, without a locale or a phrase store, sent as JSON and checked again on the other side
- **One meaning, one place:** a definition says which status and flavor each message has, and the ids become types
- **Errors for the logger:** `MessageError` and `isRejection` tell [`olo-logger`](https://github.com/seb-luk/olo-logger) whether the caller made a mistake
- **Validation messages:** one message per Zod issue, chosen by its kind, with its path, in English and German
- **Rendering at the edge** with the app's [`olo-phrases`](https://github.com/seb-luk/olo-phrases) store, to an element of an [`olo-rich-text`](https://github.com/seb-luk/olo-rich-text) extension that keeps every field of the message

```sh
npm install olo-message zod
```

The package is ESM only and runs in browsers and server runtimes.

## Quick start

```ts
import { defineMessages, oloteoMessages, Result } from 'olo-message';

export const Messages = defineMessages({
  ...oloteoMessages,
  shop_outOfStock: { status: 409, flavor: 'warning' },
  shop_ordered: { status: 201, flavor: 'success' },
});

const result = Messages.result('shop_ordered', order);
// { messages: [{ id: 'shop_ordered', status: 201, flavor: 'success' }], content: order }

Result.isSuccess(result); // true
Result.status(result); // 201

throw Messages.error('common_notFound'); // a MessageError
```

When the app answers a request, it renders the messages in the user's locale:

```ts
import { renderResult } from 'olo-message';

const body = renderResult(result, { phrases, locale: request.locales, definition: Messages });
```

## Messages

A message is plain data:

```ts
{ id: 'contentManagement_badPayload', status: 400, flavor: 'error', values: { part: 'title' }, path: ['title'] }
```

| Field | Meaning |
| --- | --- |
| `id` | The phrase id of its text, a domain and a key joined by `_` |
| `status` | The HTTP status that the message means |
| `flavor` | `success`, `info`, `warning` or `error`. `success` and `info` are successes. |
| `values` | Values for the substitutes of the text: strings and numbers |
| `source` | What the message is about, when a report has messages about several services |
| `path` | Where in the input a problem is |

Success follows from the flavor alone, never from the status. Check messages that come from outside with `MessageSchema` or `new Message(raw)`.

| Tool | What it does |
| --- | --- |
| `Message.isSuccess(message)` | `true` for `success` and `info` |
| `Message.isRejection(message)` | `true` for a status from 400 to 499 |
| `Message.fromElement(element)` | The message of a rendered message element |

## Definitions

`defineMessages` maps message ids to their status and flavor. `fallback: true` marks the message whose text stands in for its status when another message has no text.

| Method | What it does |
| --- | --- |
| `create(id, { values, source, path })` | The message |
| `error(id, options)` | A `MessageError` with the message. `cause` is passed on. |
| `result(id, content, options)` | A result with the message and the content |
| `summarize(result, { success, partial, failure })` | The result with one message for all of its messages |
| `fromZod(zodError, options)` | A `MessageError` with one message per issue |
| `fallback(status)` | The id of the fallback for the status, otherwise for its hundred |
| `has(id)`, `specs` | Whether an id is defined, and the specs |

`defineMessages` throws a `TypeError` for an invalid id, status or flavor, and for two fallbacks with one status.

`summarize` keeps the three cases of the old `combine`: `success` if all messages are successes, `failure` if all fail, and `partial` if some fail, or if all fail and there is no `failure`. With only `success`, the failing messages are kept. The default is `{ success: 'common_success', partial: 'common_serverError' }`.

## Results

A result is messages and, optionally, content:

```ts
type ResultData<T> = Readonly<{ messages: readonly MessageData[]; content?: T }>;
```

| Tool | What it does |
| --- | --- |
| `Result.isSuccess(result)` | `true` if it has messages and all are successes |
| `Result.status(result)` | The status of the first message that isn't a success, otherwise of the first message |
| `Result.all([a, b])`, `Result.all({ a, b })` | One result with all messages in order, and the contents at the same positions or keys |
| `Result.concat(result, messages)` | The result with more messages |
| `ResultSchema(contentSchema)` | The schema of a result with that content |

A result without messages hasn't started. It isn't a success, and its status is 503.

## Errors and logging

```ts
import { createLogger } from 'olo-logger';
import { isRejection } from 'olo-message';

const logger = createLogger({ app: 'shop', outputs, isRejection });
```

`isRejection` is true for a `MessageError` whose messages all have a status from 400 to 499. The logger then records it as `rejected` with `warn`, and other errors as `failed` with `error`. Errors are recognised by a brand, so two copies of the package recognise each other's errors. `isMessageError` checks for any `MessageError`.

The `message` of a `MessageError` is the ids of its messages, joined by `,`. `toJSON` gives `{ name, message, code, messages, stack }` for the logger, where `code` is the first status. Send the messages in a response, not the error.

## Validation messages

```ts
const parsed = OrderSchema.safeParse(body);
if (!parsed.success) throw Messages.fromZod(parsed.error, { input: body });
// { id: 'validation_tooShort', status: 400, flavor: 'error', values: { minimum: 3, count: 3, part: 'name' }, path: ['name'] }
```

| Zod issue | Message |
| --- | --- |
| `invalid_type`, the value is missing | `validation_missing` |
| `invalid_type` | `validation_invalidType` |
| `too_small`, `too_big` of a string | `validation_tooShort`, `validation_tooLong`, `validation_wrongLength` for an exact length |
| `too_small`, `too_big` of an array, set or file | `validation_tooFew`, `validation_tooMany`, `validation_wrongCount` for an exact count |
| `too_small`, `too_big` of anything else | `validation_tooSmall`, `validation_tooLarge` |
| `invalid_format` | `validation_invalidFormat` |
| `not_multiple_of` | `validation_notMultipleOf` |
| `invalid_value` | `validation_invalidValue` |
| `unrecognized_keys` | `validation_unknownKeys` |
| Anything else | `validation_invalid` |

All of them have the status 400 and the flavor `error`, so the error is a rejection. Every message gets the path of the issue and `values.part`, the path joined by `.`.

| Option | What it does |
| --- | --- |
| `input` | The parsed data. A value missing at the path of an issue is `validation_missing`. Without it, Zod doesn't say whether a value is missing, unless it parses with `reportInput`. |
| `ids` | Replaces the message for a kind of issue: `{ invalid_format: 'shop_invalidEmail' }` |
| `id` | One message for every issue |

The texts are `validationPhrases`, in `en-GB` and `de-DE`. Add them to your store:

```ts
const phrases = createPhrases({ locales: AppLocale, catalogues: [...oloteoPhrases, ...validationPhrases] });
```

The messages are `validationMessages`, which `oloteoMessages` contains. Spread `validationMessages` alone if you don't want the old Oloteo messages.

## Rendering

```ts
renderMessage(Messages.create('common_notFound'), { phrases, locale: 'de-DE', definition: Messages });
```

```jsonc
{
  "type": "group",
  "role": "message",
  "id": "common_notFound",
  "classification": ["error"],
  "status": 404,
  "lang": "de-DE",
  "content": [{ "type": "text", "role": "paragraph", "content": "Der gewünschte Inhalt ist nicht vorhanden." }]
}
```

1. The text is the phrase with the message's id, in the best locale of the request, with the values in place.
2. Without that phrase, the text of the fallback for the status is used, then the fallback for its hundred: `413` uses the fallback for `400`.
3. A placeholder that is left, such as an embed of a missing term, becomes its label as text.
4. Without any text, the element has no content. It still carries the message.

Rendering never throws. `lang` is the locale the text was found in.

### Messages in rich text

The element belongs to `messageExtension`, an extension of `olo-rich-text`. Its flavor is its classification, and its other fields are properties of the extension, so they survive `enrich`, HTML and the Markdown dialect. Add the extension to a definition that can contain messages, such as the text of your entities:

```ts
import { messageExtension } from 'olo-message';

export const EntityText = defineRichText({ id: OloId, rels: [...], parts: [...], extensions: [messageExtension] });
```

A message can then take the place of content that couldn't be loaded, through `EntityText.enrich`. `MessageText` is a definition for rendered messages alone, for example to check them in a frontend:

```ts
const element = MessageText.schema.parse(raw);
if (messageExtension.is(element)) Message.fromElement(element); // the message
```

## The preset

`oloteoMessages` holds the messages of the old Oloteo apps and the validation messages. Their texts are `oloteoPhrases` of `olo-phrases` and `validationPhrases`. It is a plain object, so spread it and add or replace entries.

| Message | Status | Flavor |
| --- | --- | --- |
| `common_success`, `common_substituted`, `common_noChangesRequired` | 200 | success |
| `common_noContent` | 204 | success |
| `common_partialContent` | 206 | warning |
| `common_moved` | 301 | success |
| `common_badRequest` | 400 | error |
| `common_notAuthorized` | 401 | warning |
| `common_forbidden` | 403 | warning |
| `common_notFound` | 404 | error |
| `common_toBigPayload` | 413 | error |
| `common_unsupportedMediaType` | 415 | error |
| `common_bodyUnparsable` | 422 | error |
| `common_toManyRequests` | 429 | error |
| `common_serverError` | 500 | error |
| `common_serviceUnavailable`, `frontend_serverNotResponding` | 503 | error |
| `contentManagement_*` | 200, 206, 400, 404, 415 or 500 | as in the old message files |
| `search_searchSuccess` | 200 | success |

The `common_` messages are the fallbacks of their statuses, apart from `common_substituted` and `common_noChangesRequired`.

## Moving from the old library

| 0.x of Oloteo | 0.1 |
| --- | --- |
| `new OloMessage(key, locale, …)`, rendered in the constructor | `Messages.create(id, options)`, plain data. `renderMessage` renders it when it is sent. |
| `MessageKey` enum | The ids of a definition, as types. The old ones are `oloteoMessages`. |
| `MessageCode`, with `0` and `250` | `status`, a real HTTP status. A result without messages hasn't started. |
| `MessageFlavor.ERROR` | `'error'` |
| `evaluateSuccess` and its options | `Message.isSuccess`, `Result.isSuccess` |
| `getToHttpResponseCode` | `Result.status` |
| `OloMessageList` and `combine` | An array of messages, and `Messages.summarize` |
| `OloContainer` | `ResultData`, plain |
| `OloError` with `reports` and `log()` | `MessageError` with `messages`, logged by `olo-logger` through `isRejection` |
| `refernce` | `source` |
| Validation errors of `jsonschema` | `Messages.fromZod` |
| Changed statuses | `common_substituted` 250 → 200, `common_noChangesRequired` 304 → 200, `common_toBigPayload` 400 → 413, `contentManagement_wrongFiletype` 500 → 415, `frontend_serverNotResponding` 500 → 503 |

## License

MIT
