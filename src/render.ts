import type { Phrases, PhraseTextElement } from 'olo-phrases';
import { transform } from 'olo-rich-text';
import type { MessageDefinition } from './define.js';
import type { MessageElement, MessageTextElement } from './element.js';
import type { MessageData } from './message.js';
import type { ResultData } from './result.js';

/** What rendering needs: the app's phrase store, the locale of the request, and the definition for the fallbacks. */
export interface RenderOptions {
  /** The phrase store that the app creates, with the catalogues of the messages' texts. */
  readonly phrases: Phrases;
  /** A tag or a request: a list of tags, best first. Without one, the default locale of the store. */
  readonly locale?: string | readonly unknown[];
  /** The definition whose fallbacks stand in for a status when a message has no text. */
  readonly definition?: Pick<MessageDefinition, 'fallback'>;
}

/** A result with its messages rendered, and its content unchanged. */
export type RenderedResult<T = unknown> = Readonly<{ messages: readonly MessageElement[]; content?: T }>;

/** The text of the message, of the fallback for its status, or of the fallback for its hundred. */
const find = (message: MessageData, { phrases, locale, definition }: RenderOptions) => {
  const options = { ...(locale !== undefined && { locale }), ...(message.values && { values: message.values }) };
  const text = phrases.get(message.id, options);
  if (text) {
    return text;
  }
  for (const status of [message.status, message.status - (message.status % 100)]) {
    const fallback = definition?.fallback(status);
    const found = fallback && fallback !== message.id ? phrases.get(fallback, options) : undefined;
    if (found) {
      return found;
    }
  }
  return undefined;
};

/** Placeholders that are left become their label as plain text, or nothing without one. */
const withoutPlaceholders = (text: PhraseTextElement): PhraseTextElement =>
  transform(text, (element) => (element.type === 'placeholder' ? (element.content.label ?? '') : undefined));

/** The children of the message element: the paragraphs of a section, or the text itself, without its `lang`. */
const childrenOf = (text: PhraseTextElement): MessageTextElement[] => {
  const { lang: _, ...rest } = text;
  const children = rest.type === 'group' && rest.role === 'section' && rest.content ? rest.content : [rest];
  return children as MessageTextElement[];
};

/**
 * Renders a message in the locale of the request: a rich-text element with the role `message`, every field of the
 * message, the locale its text was found in as `lang`, and its text as content. A message without a text in the
 * store gets the text of the fallback for its status, then for its hundred, and otherwise no content. Never throws.
 *
 * @example
 * renderMessage(message, { phrases, locale: request, definition: Messages });
 * // { role: 'message', id: 'common_notFound', classification: ['error'], status: 404, lang: 'de-DE', content: [ … ] }
 */
export function renderMessage(message: MessageData, options: RenderOptions): MessageElement {
  const { id, status, flavor, values, source, path } = message;
  const element: MessageElement = {
    type: 'group',
    role: 'message',
    id,
    classification: [flavor],
    status,
    ...(values && { values }),
    ...(source !== undefined && { source }),
    ...(path && { path }),
  };
  let text: PhraseTextElement | undefined;
  try {
    text = find(message, options);
  } catch {
    // A store that throws must not stop the answer that the message is part of.
    text = undefined;
  }
  if (!text) {
    return element;
  }
  const clean = withoutPlaceholders(text);
  return { ...element, ...(clean.lang && { lang: clean.lang }), content: childrenOf(clean) };
}

/** Renders every message of a result, and keeps its content. */
export function renderResult<T>(result: ResultData<T>, options: RenderOptions): RenderedResult<T> {
  return { ...result, messages: result.messages.map((message) => renderMessage(message, options)) };
}
