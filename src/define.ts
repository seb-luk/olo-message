import { MessageError } from './error.js';
import { type Flavor, flavors, isMessageId, Message, type MessageData } from './message.js';
import type { ResultData } from './result.js';
import { type FromZodOptions, fromZod } from './zod.js';

/** The status and flavor of one message id in a definition. */
export interface MessageSpec {
  /** The HTTP status that the message means, from 100 to 599. */
  readonly status: number;
  /** Whether the message reports a success. */
  readonly flavor: Flavor;
  /** Whether the text of this message stands in for its status, when a message has no text in the store. */
  readonly fallback?: boolean;
}

/** What a message gets besides its id: values for its text, what it is about, and where in the input it is. */
export interface CreateOptions {
  readonly values?: MessageData['values'];
  readonly source?: string;
  readonly path?: MessageData['path'];
}

/** The ids that `summarize` uses for the three cases. */
export interface SummaryIds<I extends string> {
  /** All messages are successes. */
  readonly success: I;
  /** Some fail. Also all fail, if there is no `failure`. Without it, the failing messages are kept. */
  readonly partial?: I;
  /** All fail. */
  readonly failure?: I;
}

/** What `defineMessages` returns. */
export interface MessageDefinition<I extends string = string> {
  /** The specs, by message id. */
  readonly specs: Readonly<Record<I, MessageSpec>>;
  /** Whether a string is an id of this definition. */
  has(id: string): id is I;
  /** The message with the id, with its status and flavor. */
  create(id: I, options?: CreateOptions): MessageData;
  /** A `MessageError` with the message. */
  error(id: I, options?: CreateOptions & ErrorOptions): MessageError;
  /** A result with the message and, optionally, content. */
  result<T>(id: I, content?: T, options?: CreateOptions): ResultData<T>;
  /**
   * The result with its messages summarised: the message `success` if all are successes, otherwise `partial` or
   * `failure`, or the failing messages themselves (see {@link SummaryIds}). A result without messages stays as it
   * is. The default is `{ success: 'common_success', partial: 'common_serverError' }`.
   */
  summarize<T>(result: ResultData<T>, ids?: SummaryIds<I>): ResultData<T>;
  /** The id of the fallback for a status: for the status itself, otherwise for its hundred. */
  fallback(status: number): I | undefined;
  /**
   * A `MessageError` with one message per issue of a `ZodError`, chosen by the kind of issue, with its path. The
   * validation messages must be defined, as they are in `oloteoMessages` and `validationMessages`, unless `id` or
   * `ids` replace them.
   */
  fromZod(error: Parameters<typeof fromZod>[0], options?: FromZodOptions<I>): MessageError;
}

/** The message ids of a definition. */
export type MessageIdOf<D> = D extends MessageDefinition<infer I> ? I : never;

const defaultSummary = { success: 'common_success', partial: 'common_serverError' };

const check = (id: string, spec: MessageSpec): void => {
  if (!isMessageId(id)) {
    throw new TypeError(`"${id}" isn't a message id: a domain and a key, joined by "_"`);
  }
  if (!Number.isInteger(spec.status) || spec.status < 100 || spec.status > 599) {
    throw new TypeError(`The status of "${id}" must be an integer from 100 to 599, not ${spec.status}`);
  }
  if (!flavors.includes(spec.flavor)) {
    throw new TypeError(`The flavor of "${id}" must be one of ${flavors.join(', ')}, not "${spec.flavor}"`);
  }
};

/**
 * Defines messages: the status and flavor of each message id. The ids become types, and the definition creates
 * messages, errors and results with them. Throws a `TypeError` for an invalid id, status or flavor, and for two
 * fallbacks with the same status.
 *
 * @example
 * export const Messages = defineMessages({
 *   ...oloteoMessages,
 *   shop_outOfStock: { status: 409, flavor: 'warning' },
 * });
 *
 * Messages.create('shop_outOfStock'); // { id: 'shop_outOfStock', status: 409, flavor: 'warning' }
 */
export function defineMessages<const S extends Record<string, MessageSpec>>(
  specs: S,
): MessageDefinition<Extract<keyof S, string>> {
  type I = Extract<keyof S, string>;
  const fallbacks = new Map<number, I>();
  for (const [id, spec] of Object.entries(specs) as [I, MessageSpec][]) {
    check(id, spec);
    if (spec.fallback) {
      const other = fallbacks.get(spec.status);
      if (other) {
        throw new TypeError(`"${other}" and "${id}" are both the fallback for ${spec.status}`);
      }
      fallbacks.set(spec.status, id);
    }
  }
  const frozen = Object.freeze({ ...specs });

  const has = (id: string): id is I => Object.hasOwn(frozen, id);

  const create = (id: I, options: CreateOptions = {}): MessageData => {
    if (!has(id)) {
      throw new TypeError(`"${id}" isn't defined`);
    }
    const { status, flavor } = frozen[id];
    const { values, source, path } = options;
    return {
      id,
      status,
      flavor,
      ...(values && { values }),
      ...(source !== undefined && { source }),
      ...(path && { path }),
    };
  };

  return Object.freeze({
    specs: frozen,
    has,
    create,
    error(id: I, options: CreateOptions & ErrorOptions = {}): MessageError {
      const { cause, ...rest } = options;
      return new MessageError([create(id, rest)], 'cause' in options ? { cause } : undefined);
    },
    result<T>(id: I, content?: T, options?: CreateOptions): ResultData<T> {
      return content === undefined ? { messages: [create(id, options)] } : { messages: [create(id, options)], content };
    },
    summarize<T>(result: ResultData<T>, ids: SummaryIds<I> = defaultSummary as SummaryIds<I>): ResultData<T> {
      if (result.messages.length === 0) {
        return result;
      }
      const failing = result.messages.filter((message) => !Message.isSuccess(message));
      const id =
        failing.length === 0
          ? ids.success
          : failing.length === result.messages.length
            ? (ids.failure ?? ids.partial)
            : ids.partial;
      return { ...result, messages: id === undefined ? failing : [create(id)] };
    },
    fallback(status: number): I | undefined {
      return fallbacks.get(status) ?? fallbacks.get(status - (status % 100));
    },
    fromZod(error: Parameters<typeof fromZod>[0], options?: FromZodOptions<I>): MessageError {
      return fromZod(error, create, options);
    },
  });
}
