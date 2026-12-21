import { PhraseId } from 'olo-phrases';
import { z } from 'zod';

/** The flavors of a message. `success` and `info` are successes, `warning` and `error` aren't. */
export const flavors = ['success', 'info', 'warning', 'error'] as const;

/** Whether a message reports a success: `success`, `info`, `warning` or `error`. */
export type Flavor = (typeof flavors)[number];

/** A domain and a key, as the catalogues of `olo-phrases` name them, joined by `_`. */
const idPattern = /^[A-Za-z][A-Za-z0-9-]*_[A-Za-z][A-Za-z0-9-]*$/;

/** A string or a plain id becomes the text form of the id. Anything else stays as it is and fails. */
const toId = (raw: unknown): unknown => {
  const id = PhraseId.from(raw);
  return id ? PhraseId.format(id) : raw;
};

/** Whether a string is a valid message id. */
export const isMessageId = (text: string): boolean => idPattern.test(text);

/** The id of a message in its text form only, as a message element carries it. */
export const MessageIdTextSchema = z.string().regex(idPattern, 'A message id is a domain and a key, joined by "_"');

/** The id of a message: the phrase id of its text, as a string such as `common_notFound`. A plain id is formatted. */
export const MessageIdSchema = z.preprocess(toId, MessageIdTextSchema);

/** The status of a message: an HTTP status from 100 to 599. */
export const StatusSchema = z.int().min(100).max(599);

/** The flavor of a message. */
export const FlavorSchema = z.enum(flavors);

/** Values for the substitutes of the text: strings and numbers. */
export const ValuesSchema = z.record(z.string(), z.union([z.string(), z.number()]));

/** What a message is about, when a report has messages about several services or parts. */
export const SourceSchema = z.string();

/** Where in the input a problem is. */
export const PathSchema = z.array(z.union([z.string(), z.int()]));

/** The schema of a message. A plain id is turned into its text form. */
export const MessageSchema = z.object({
  id: MessageIdSchema,
  status: StatusSchema,
  flavor: FlavorSchema,
  values: ValuesSchema.optional(),
  source: SourceSchema.optional(),
  path: PathSchema.optional(),
});

/** A message: plain data that says how something went. */
export type MessageData = Readonly<z.infer<typeof MessageSchema>>;

/** The fields of a message element that carry the message. */
export interface MessageFields {
  readonly id: string;
  readonly status: number;
  readonly classification?: readonly string[];
  readonly values?: MessageData['values'];
  readonly source?: string;
  readonly path?: MessageData['path'];
}

const isFlavor = (name: string): name is Flavor => (flavors as readonly string[]).includes(name);

/**
 * A message, checked once. The static tools work on plain messages without an instance.
 *
 * @example
 * Message.isSuccess({ id: 'common_notFound', status: 404, flavor: 'error' }); // false
 * new Message(raw).isRejection();
 */
export class Message {
  /** `true` for the flavors `success` and `info`. The status doesn't matter. */
  static isSuccess(message: MessageData): boolean {
    return message.flavor === 'success' || message.flavor === 'info';
  }

  /** `true` for a status from 400 to 499: the caller made a mistake. */
  static isRejection(message: MessageData): boolean {
    return message.status >= 400 && message.status <= 499;
  }

  /**
   * The message of a validated message element: the flavor from the classification that is a flavor, and the rest
   * from the properties of `messageExtension`. Other classifications, such as those that `enrich` adds, are ignored.
   */
  static fromElement(element: MessageFields): MessageData {
    const { id, status, values, source, path } = element;
    // The extension requires exactly one flavor, so a validated element has one.
    const flavor = element.classification?.find(isFlavor) ?? 'error';
    return {
      id,
      status,
      flavor,
      ...(values && { values }),
      ...(source !== undefined && { source }),
      ...(path && { path }),
    };
  }

  /** The checked message. */
  readonly data: MessageData;

  /** Checks raw data. Throws a `ZodError` if it isn't a message. */
  constructor(raw: unknown) {
    this.data = MessageSchema.parse(raw);
  }

  /** {@link Message.isSuccess} for this message. */
  isSuccess(): boolean {
    return Message.isSuccess(this.data);
  }

  /** {@link Message.isRejection} for this message. */
  isRejection(): boolean {
    return Message.isRejection(this.data);
  }

  /** The plain message. */
  toJSON(): MessageData {
    return this.data;
  }
}
