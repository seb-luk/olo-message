import type { z } from 'zod';
import type { CreateOptions } from './define.js';
import { MessageError } from './error.js';
import type { MessageData } from './message.js';
import type { validationMessages } from './presets.js';

/** An issue of a `ZodError`. */
type Issue = z.core.$ZodIssue;

/** The kind of a Zod issue, such as `invalid_type`. */
export type IssueCode = Issue['code'];

/** The id of a validation message. */
export type ValidationMessageId = keyof typeof validationMessages;

/** The options of `fromZod`. */
export interface FromZodOptions<I extends string = string> {
  /** One message for every issue, like the old `badPayload`. */
  readonly id?: I;
  /** Replaces the message for a kind of issue: `{ invalid_format: 'shop_invalidEmail' }`. */
  readonly ids?: Partial<Record<IssueCode, I>>;
  /** The data that was parsed. A value missing at the path of an `invalid_type` issue is `validation_missing`. */
  readonly input?: unknown;
}

type Values = NonNullable<MessageData['values']>;
type Choice = readonly [ValidationMessageId, Values?];

const noValue = Symbol('no value');

/** The value at the path, or `noValue` if a step of the path doesn't exist. */
const at = (input: unknown, path: readonly PropertyKey[]): unknown => {
  let value = input;
  for (const key of path) {
    if (typeof value !== 'object' || value === null || !(key in value)) {
      return noValue;
    }
    value = (value as Record<PropertyKey, unknown>)[key];
  }
  return value;
};

const isMissing = (issue: Issue, options: FromZodOptions): boolean => {
  if ('input' in issue) {
    return issue.input === undefined;
  }
  if (!('input' in options)) {
    return false;
  }
  const value = at(options.input, issue.path);
  return value === noValue || value === undefined;
};

/** A value that a message can carry: a number stays one if it is safe, anything else becomes text. */
const plain = (value: unknown): string | number =>
  typeof value === 'number' || (typeof value === 'bigint' && Number.isSafeInteger(Number(value)))
    ? Number(value)
    : String(value);

/** The words of a size, by the origin of the issue. Lengths and counts are counted, other sizes compared. */
const kinds = {
  string: { small: 'validation_tooShort', big: 'validation_tooLong', exact: 'validation_wrongLength' },
  array: { small: 'validation_tooFew', big: 'validation_tooMany', exact: 'validation_wrongCount' },
  set: { small: 'validation_tooFew', big: 'validation_tooMany', exact: 'validation_wrongCount' },
  file: { small: 'validation_tooFew', big: 'validation_tooMany', exact: 'validation_wrongCount' },
} as const satisfies Record<string, Record<'small' | 'big' | 'exact', ValidationMessageId>>;

const isKind = (origin: string): origin is keyof typeof kinds => Object.hasOwn(kinds, origin);

/**
 * A bound that is allowed. An exclusive bound of an integer is raised or lowered by one, so the text always gives
 * a value that passes. A date becomes its ISO form.
 */
const bound = (value: number | bigint, origin: string, inclusive: boolean | undefined, step: 1 | -1) => {
  if (origin === 'date') {
    return new Date(Number(value)).toISOString();
  }
  const exclusive = inclusive === false && (typeof value === 'bigint' || Number.isInteger(value));
  return plain(exclusive ? (typeof value === 'bigint' ? value + BigInt(step) : value + step) : value);
};

const size = (issue: z.core.$ZodIssueTooSmall | z.core.$ZodIssueTooBig): Choice => {
  const small = issue.code === 'too_small';
  const limit = small ? issue.minimum : issue.maximum;
  const value = bound(limit, issue.origin, issue.inclusive, small ? 1 : -1);
  const name = small ? 'minimum' : 'maximum';
  if (isKind(issue.origin)) {
    const words = kinds[issue.origin];
    return [issue.exact ? words.exact : small ? words.small : words.big, { [name]: value, count: value }];
  }
  return [small ? 'validation_tooSmall' : 'validation_tooLarge', { [name]: value }];
};

const choose = (issue: Issue, options: FromZodOptions): Choice => {
  switch (issue.code) {
    case 'invalid_type':
      return isMissing(issue, options)
        ? ['validation_missing']
        : ['validation_invalidType', { expected: issue.expected }];
    case 'too_small':
    case 'too_big':
      return size(issue);
    case 'invalid_format':
      return ['validation_invalidFormat', { format: issue.format }];
    case 'not_multiple_of':
      return ['validation_notMultipleOf', { divisor: plain(issue.divisor) }];
    case 'invalid_value':
      return ['validation_invalidValue', { options: issue.values.map(String).join(', ') }];
    case 'unrecognized_keys':
      return ['validation_unknownKeys', { keys: issue.keys.join(', ') }];
    default:
      return ['validation_invalid'];
  }
};

/** The path of an issue as a message carries it: symbols become text. */
const pathOf = (issue: Issue): (string | number)[] =>
  issue.path.map((key) => (typeof key === 'symbol' ? String(key) : key));

/**
 * Turns the issues of a `ZodError` into a `MessageError` with one message per issue. The kind of issue chooses the
 * message, and every message gets the issue's `path` and `values.part`, the path joined by `.`. The `ZodError` is the
 * cause.
 */
export function fromZod<I extends string>(
  error: z.ZodError | { readonly issues: readonly Issue[] },
  create: (id: I, options: CreateOptions) => MessageData,
  options: FromZodOptions<I> = {},
): MessageError {
  const messages = error.issues.map((issue) => {
    const [chosen, details] = choose(issue, options);
    const id = options.id ?? options.ids?.[issue.code] ?? (chosen as string as I);
    const path = pathOf(issue);
    const values: Values = { ...details, ...(path.length > 0 && { part: path.join('.') }) };
    return create(id, { ...(Object.keys(values).length > 0 && { values }), path });
  });
  return new MessageError(messages, { cause: error });
}
