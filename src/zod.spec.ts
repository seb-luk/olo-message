import { defineLocales, oloteoLocales } from 'olo-locale';
import { createPhrases, PhraseText } from 'olo-phrases';
import { plain } from 'olo-rich-text/plain';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { defineMessages, isRejection, type MessageData, validationMessages, validationPhrases } from './index.js';

const Messages = defineMessages({
  ...validationMessages,
  shop_invalidEmail: { status: 400, flavor: 'error' },
  contentManagement_badPayload: { status: 400, flavor: 'error' },
});

class AppLocale extends defineLocales(oloteoLocales) {}
const phrases = createPhrases({ locales: AppLocale, catalogues: validationPhrases });
const toText = PhraseText.exporter(plain);

/** The messages of parsing the input with the schema. */
const messagesOf = (schema: z.ZodType, input: unknown, options?: Parameters<typeof Messages.fromZod>[1]) => {
  const result = schema.safeParse(input);
  if (result.success) throw new Error('The input passed');
  return Messages.fromZod(result.error, options).messages;
};

const only = (schema: z.ZodType, input: unknown, options?: Parameters<typeof Messages.fromZod>[1]) => {
  const messages = messagesOf(schema, input, options);
  expect(messages).toHaveLength(1);
  return messages[0] as MessageData;
};

const text = (message: MessageData, locale: string) => {
  const element = phrases.get(message.id, { locale, values: message.values });
  return element && toText(element);
};

describe('fromZod', () => {
  it.each([
    ['a wrong type', z.object({ a: z.string() }), { a: 1 }, 'validation_invalidType', { expected: 'string' }],
    ['a short string', z.object({ a: z.string().min(3) }), { a: 'x' }, 'validation_tooShort', { minimum: 3, count: 3 }],
    ['a long string', z.object({ a: z.string().max(2) }), { a: 'xyz' }, 'validation_tooLong', { maximum: 2, count: 2 }],
    [
      'a string of the wrong length',
      z.object({ a: z.string().length(2) }),
      { a: 'x' },
      'validation_wrongLength',
      { minimum: 2, count: 2 },
    ],
    [
      'a short array',
      z.object({ a: z.array(z.int()).min(2) }),
      { a: [1] },
      'validation_tooFew',
      { minimum: 2, count: 2 },
    ],
    [
      'a long array',
      z.object({ a: z.array(z.int()).max(1) }),
      { a: [1, 2] },
      'validation_tooMany',
      { maximum: 1, count: 1 },
    ],
    [
      'an array of the wrong length',
      z.object({ a: z.array(z.int()).length(1) }),
      { a: [] },
      'validation_wrongCount',
      { minimum: 1, count: 1 },
    ],
    [
      'a small set',
      z.object({ a: z.set(z.int()).min(2) }),
      { a: new Set([1]) },
      'validation_tooFew',
      { minimum: 2, count: 2 },
    ],
    ['a small number', z.object({ a: z.number().min(5) }), { a: 4 }, 'validation_tooSmall', { minimum: 5 }],
    ['a large number', z.object({ a: z.number().max(5) }), { a: 6 }, 'validation_tooLarge', { maximum: 5 }],
    ['an exclusive minimum', z.object({ a: z.int().gt(5) }), { a: 5 }, 'validation_tooSmall', { minimum: 6 }],
    ['an exclusive maximum', z.object({ a: z.int().lt(5) }), { a: 5 }, 'validation_tooLarge', { maximum: 4 }],
    ['an exclusive bigint', z.object({ a: z.bigint().gt(5n) }), { a: 5n }, 'validation_tooSmall', { minimum: 6 }],
    ['an exclusive fraction', z.object({ a: z.number().gt(0.5) }), { a: 0.5 }, 'validation_tooSmall', { minimum: 0.5 }],
    [
      'an early date',
      z.object({ a: z.date().min(new Date(0)) }),
      { a: new Date(-1) },
      'validation_tooSmall',
      { minimum: '1970-01-01T00:00:00.000Z' },
    ],
    ['an invalid format', z.object({ a: z.email() }), { a: 'no' }, 'validation_invalidFormat', { format: 'email' }],
    ['not a multiple', z.object({ a: z.number().multipleOf(5) }), { a: 7 }, 'validation_notMultipleOf', { divisor: 5 }],
    [
      'a value of an enum',
      z.object({ a: z.enum(['x', 'y']) }),
      { a: 'z' },
      'validation_invalidValue',
      { options: 'x, y' },
    ],
    ['a literal', z.object({ a: z.literal(3) }), { a: 4 }, 'validation_invalidValue', { options: '3' }],
    ['a union', z.object({ a: z.union([z.string(), z.number()]) }), { a: true }, 'validation_invalid', {}],
    [
      'a refinement',
      z.object({ a: z.string().refine(() => false, 'Not localised') }),
      { a: 'x' },
      'validation_invalid',
      {},
    ],
  ])('turns %s into its message', (_, schema, input, id, values) => {
    expect(only(schema, input)).toEqual({
      id,
      status: 400,
      flavor: 'error',
      values: { ...values, part: 'a' },
      path: ['a'],
    });
  });

  it('turns an invalid key into validation_invalid, with the path of the key', () => {
    expect(only(z.object({ a: z.record(z.string().min(2), z.int()) }), { a: { y: 1 } })).toEqual({
      id: 'validation_invalid',
      status: 400,
      flavor: 'error',
      values: { part: 'a.y' },
      path: ['a', 'y'],
    });
  });

  it('lists unknown keys, with the path of their object', () => {
    expect(only(z.strictObject({ a: z.strictObject({}) }), { a: { x: 1, y: 2 } })).toMatchObject({
      id: 'validation_unknownKeys',
      values: { keys: 'x, y', part: 'a' },
      path: ['a'],
    });
  });

  it('gives no part for an issue at the root', () => {
    expect(only(z.string(), 1)).toEqual({
      id: 'validation_invalidType',
      status: 400,
      flavor: 'error',
      values: { expected: 'string' },
      path: [],
    });
  });

  it('joins a nested path with "."', () => {
    const message = only(z.object({ title: z.record(z.string(), z.string()) }), { title: { 'de-DE': 1 } });
    expect(message).toMatchObject({ values: { part: 'title.de-DE' }, path: ['title', 'de-DE'] });
  });

  it('gives one message per issue', () => {
    const schema = z.object({ a: z.string(), b: z.int(), c: z.array(z.string()) });
    const messages = messagesOf(schema, { a: 1, b: 'x', c: [1, 'y', 2] });
    expect(messages.map(({ path }) => path)).toEqual([['a'], ['b'], ['c', 0], ['c', 2]]);
  });

  describe('a missing value', () => {
    const schema = z.object({ a: z.string(), b: z.object({ c: z.int() }) });

    it('is recognised from the input that the caller passes', () => {
      const input = { b: {} };
      expect(messagesOf(schema, input, { input }).map(({ id }) => id)).toEqual([
        'validation_missing',
        'validation_missing',
      ]);
    });

    it('is recognised from the issue with reportInput', () => {
      const result = schema.safeParse({ b: { c: undefined } }, { reportInput: true });
      expect(result.error && Messages.fromZod(result.error).messages.map(({ id }) => id)).toEqual([
        'validation_missing',
        'validation_missing',
      ]);
    });

    it('is a wrong type without either', () => {
      expect(only(z.object({ a: z.string() }), {})).toMatchObject({ id: 'validation_invalidType' });
    });

    it('is not a value that is null', () => {
      const input = { a: null, b: { c: 1 } };
      expect(only(schema, input, { input })).toMatchObject({ id: 'validation_invalidType' });
    });
  });

  it('replaces the message for a kind of issue with ids', () => {
    const message = only(
      z.object({ email: z.email() }),
      { email: 'no' },
      { ids: { invalid_format: 'shop_invalidEmail' } },
    );
    expect(message).toEqual({
      id: 'shop_invalidEmail',
      status: 400,
      flavor: 'error',
      values: { format: 'email', part: 'email' },
      path: ['email'],
    });
  });

  it('uses one message for every issue with id', () => {
    const messages = messagesOf(z.object({ a: z.string(), b: z.int() }), {}, { id: 'contentManagement_badPayload' });
    expect(messages).toMatchObject([
      { id: 'contentManagement_badPayload', values: { part: 'a' } },
      { id: 'contentManagement_badPayload', values: { part: 'b' } },
    ]);
  });

  it('gives a rejection with the ZodError as its cause', () => {
    const result = z.string().safeParse(1);
    const error = result.error && Messages.fromZod(result.error);
    expect(isRejection(error)).toBe(true);
    expect(error?.cause).toBe(result.error);
  });

  it('throws a TypeError if the validation messages are not defined', () => {
    const shop = defineMessages({ shop_invalid: { status: 400, flavor: 'error' } });
    const result = z.string().safeParse(1);
    expect(() => result.error && shop.fromZod(result.error)).toThrow(TypeError);
    expect(result.error && shop.fromZod(result.error, { id: 'shop_invalid' }).messages[0]?.id).toBe('shop_invalid');
  });
});

describe('validationPhrases', () => {
  it('has a text for every validation message, in both locales', () => {
    for (const id of Object.keys(validationMessages)) {
      expect(phrases.has(id, { locale: 'en-GB' }), `${id} in en-GB`).toBe(true);
      expect(phrases.has(id, { locale: 'de-DE' }), `${id} in de-DE`).toBe(true);
    }
  });

  it.each([
    [z.object({ title: z.string() }), {}, 'title is missing.', 'title fehlt.'],
    [
      z.object({ title: z.string().min(1) }),
      { title: '' },
      'title must have at least 1 character.',
      'title muss mindestens 1 Zeichen haben.',
    ],
    [
      z.object({ tags: z.array(z.string()).max(3) }),
      { tags: ['a', 'b', 'c', 'd'] },
      'tags must have at most 3 entries.',
      'tags darf höchstens 3 Einträge haben.',
    ],
    [
      z.object({ tags: z.array(z.string()).length(1) }),
      { tags: [] },
      'tags must have exactly 1 entry.',
      'tags muss genau 1 Eintrag haben.',
    ],
    [
      z.object({ size: z.number().max(1000) }),
      { size: 1001 },
      'size must be at most 1,000.',
      'size darf höchstens 1.000 sein.',
    ],
    [
      z.object({ kind: z.enum(['a', 'b']) }),
      { kind: 'c' },
      'kind must be one of: a, b.',
      'kind muss einer dieser Werte sein: a, b.',
    ],
    [z.string(), 1, 'The input must be of the type string.', 'Die Eingabe muss vom Typ string sein.'],
  ])('renders the text %#', (schema, input, english, german) => {
    const message = only(schema, input, { input });
    expect(text(message, 'en-GB')).toBe(english);
    expect(text(message, 'de-DE')).toBe(german);
  });
});
