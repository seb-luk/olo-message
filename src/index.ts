/**
 * Messages and results as plain data, with HTTP statuses, localised texts and validation messages.
 *
 * The design is in `architecture.md`.
 */

export {
  type CreateOptions,
  defineMessages,
  type MessageDefinition,
  type MessageIdOf,
  type MessageSpec,
  type SummaryIds,
} from './define.js';
export { type MessageElement, MessageText, type MessageTextElement, messageExtension } from './element.js';
export { isMessageError, isRejection, MessageError, type MessageErrorJSON } from './error.js';
export { type Flavor, Message, type MessageData, type MessageFields, MessageSchema } from './message.js';
export { oloteoMessages, validationMessages, validationPhrases } from './presets.js';
export { type RenderedResult, type RenderOptions, renderMessage, renderResult } from './render.js';
export { type ContentsOf, Result, type ResultData, ResultSchema } from './result.js';
export type { FromZodOptions, IssueCode, ValidationMessageId } from './zod.js';
