import { Message, type MessageData } from './message.js';

/** Marks errors of this package, so that copies of the package recognise each other's errors. */
const brand = Symbol.for('olo-message.MessageError');

/** What `toJSON` of a `MessageError` returns, in the form the records of `olo-logger` expect. */
export interface MessageErrorJSON {
  readonly name: 'MessageError';
  readonly message: string;
  /** The status of the first message, as a string. */
  readonly code?: string;
  readonly messages: readonly MessageData[];
  readonly stack?: string;
}

/**
 * An error that carries messages. Its `message` is their ids, joined by `,`, so a stack trace says what happened
 * without a phrase store.
 *
 * @example
 * throw Messages.error('common_notFound');
 */
export class MessageError extends Error {
  override readonly name = 'MessageError';

  /** The messages that say what went wrong. */
  readonly messages: readonly MessageData[];

  /** Marks the error for {@link isMessageError}. */
  readonly [brand] = true;

  constructor(messages: readonly MessageData[], options?: ErrorOptions) {
    super(messages.map(({ id }) => id).join(','), options);
    this.messages = messages;
  }

  /** The error for the logger: its name, message, the first status as `code`, the messages and the stack. */
  toJSON(): MessageErrorJSON {
    const [first] = this.messages;
    return {
      name: this.name,
      message: this.message,
      ...(first && { code: String(first.status) }),
      messages: this.messages,
      ...(this.stack && { stack: this.stack }),
    };
  }
}

/** Whether a value is a `MessageError` of any copy of the package. */
export function isMessageError(value: unknown): value is MessageError {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { [brand]?: unknown })[brand] === true &&
    Array.isArray((value as { messages?: unknown }).messages)
  );
}

/**
 * Whether a value is a `MessageError` whose messages all have a status from 400 to 499: the caller made a mistake.
 * Pass it to `createLogger` of `olo-logger`, so that these errors are logged as `rejected`.
 *
 * @example
 * createLogger({ app, outputs, isRejection });
 */
export function isRejection(value: unknown): boolean {
  return isMessageError(value) && value.messages.length > 0 && value.messages.every(Message.isRejection);
}
