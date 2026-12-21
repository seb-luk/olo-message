import { z } from 'zod';
import { Message, type MessageData, MessageSchema } from './message.js';

/**
 * What an operation returns: messages and, optionally, content. A result without messages has not started.
 *
 * @example
 * const found: ResultData<EntityData> = { messages: [Messages.create('contentManagement_found')], content: entity };
 */
export type ResultData<T = unknown> = Readonly<{ messages: readonly MessageData[]; content?: T }>;

/** The status of a result that has no messages: it hasn't started. */
export const notStartedStatus = 503;

/**
 * The schema of a result whose content has the given schema, for results that arrive from outside. Without a schema,
 * the content isn't checked.
 *
 * @example
 * ResultSchema(EntitySchema).parse(raw);
 */
export function ResultSchema<C extends z.ZodType = z.ZodUnknown>(content?: C) {
  return z.object({
    messages: z.array(MessageSchema).readonly(),
    content: ((content ?? z.unknown()) as C).optional(),
  });
}

/** The contents of results, at the same positions or keys. A missing content stays `undefined`. */
export type ContentsOf<R> = { -readonly [K in keyof R]: R[K] extends ResultData<infer T> ? T | undefined : never };

function all<const R extends readonly ResultData[]>(results: R): ResultData<ContentsOf<R>>;
function all<R extends Readonly<Record<string, ResultData>>>(results: R): ResultData<ContentsOf<R>>;
function all(results: readonly ResultData[] | Readonly<Record<string, ResultData>>): ResultData<unknown> {
  const list: readonly ResultData[] = Array.isArray(results) ? results : Object.values(results);
  const messages = list.flatMap((result) => result.messages);
  const content = Array.isArray(results)
    ? results.map((result: ResultData) => result.content)
    : Object.fromEntries(Object.entries(results).map(([key, result]) => [key, result.content]));
  return { messages, content };
}

/** Tools for plain results. */
export const Result = Object.freeze({
  /** `true` if the result has messages and all of them are successes. */
  isSuccess(result: ResultData): boolean {
    return result.messages.length > 0 && result.messages.every(Message.isSuccess);
  },

  /**
   * The status for HTTP: the status of the first message that isn't a success, otherwise of the first message, and
   * 503 without messages.
   */
  status(result: ResultData): number {
    const [first] = result.messages;
    if (!first) {
      return notStartedStatus;
    }
    return (result.messages.find((message) => !Message.isSuccess(message)) ?? first).status;
  },

  /**
   * Joins results into one: all messages in order, first by result, then within each, and the contents as an array
   * for an array, or with the same keys for an object. Without results, the joined result has no messages, so it
   * hasn't started.
   *
   * @example
   * Result.all([a, b]); // { messages: [...a.messages, ...b.messages], content: [a.content, b.content] }
   * Result.all({ user, orders }); // { messages: [...], content: { user: user.content, orders: orders.content } }
   */
  all,

  /** The result with more messages after its own, and its content unchanged. */
  concat<T>(result: ResultData<T>, messages: readonly MessageData[]): ResultData<T> {
    return { ...result, messages: [...result.messages, ...messages] };
  },
});
