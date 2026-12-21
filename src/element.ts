import { PhraseId, PhraseText } from 'olo-phrases';
import {
  defineExtension,
  defineRichText,
  type ExtensionElement,
  type RichTextOf,
  type VocabularyOf,
} from 'olo-rich-text';
import { flavors, MessageIdTextSchema, PathSchema, SourceSchema, StatusSchema, ValuesSchema } from './message.js';

/**
 * The extension of `olo-rich-text` for messages: a group with the role `message`, its flavor as its one
 * classification from the flavors, and the other fields of the message as properties. An app adds it to its own
 * definition, so that content with a message in it passes the schema.
 *
 * @example
 * export const EntityText = defineRichText({ id: OloId, rels: […], parts: […], extensions: [messageExtension] });
 */
export const messageExtension = /* @__PURE__ */ defineExtension({
  role: 'message',
  type: 'group',
  classification: flavors,
  properties: {
    id: MessageIdTextSchema,
    status: StatusSchema,
    values: ValuesSchema.optional(),
    source: SourceSchema.optional(),
    path: PathSchema.optional(),
  },
});

/**
 * The rich text of rendered messages: the id and parts of `PhraseText` of `olo-phrases`, with `messageExtension`.
 * Its schema checks a message element that comes from outside, such as in a frontend.
 *
 * @example
 * const element = MessageText.schema.parse(raw);
 * if (messageExtension.is(element)) Message.fromElement(element);
 */
export const MessageText = /* @__PURE__ */ defineRichText({
  id: PhraseId,
  parts: PhraseText.definition.parts,
  extensions: [messageExtension],
});

/** A message rendered in one locale: an element with the role `message`, every field of the message and its text. */
export type MessageElement = ExtensionElement<typeof messageExtension, VocabularyOf<typeof MessageText>>;

/** A validated rich text of `MessageText`. */
export type MessageTextElement = RichTextOf<typeof MessageText>;
