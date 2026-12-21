import { describe, expect, expectTypeOf, it } from 'vitest';
import { defineMessages, isRejection, MessageError, type MessageIdOf, MessageSchema } from './index.js';

const Messages = defineMessages({
  common_success: { status: 200, flavor: 'success', fallback: true },
  common_noContent: { status: 204, flavor: 'info', fallback: true },
  common_badRequest: { status: 400, flavor: 'error', fallback: true },
  common_notFound: { status: 404, flavor: 'error', fallback: true },
  common_serverError: { status: 500, flavor: 'error', fallback: true },
  common_partialContent: { status: 206, flavor: 'warning' },
  shop_outOfStock: { status: 409, flavor: 'warning' },
  shop_failed: { status: 500, flavor: 'error' },
});

describe('defineMessages', () => {
  it('types the ids', () => {
    expectTypeOf<MessageIdOf<typeof Messages>>().toEqualTypeOf<
      | 'common_success'
      | 'common_noContent'
      | 'common_badRequest'
      | 'common_notFound'
      | 'common_serverError'
      | 'common_partialContent'
      | 'shop_outOfStock'
      | 'shop_failed'
    >();
    // @ts-expect-error: a misspelt id
    expect(() => Messages.create('common_notFond')).toThrow(TypeError);
  });

  it('keeps the specs', () => {
    expect(Messages.specs.shop_outOfStock).toEqual({ status: 409, flavor: 'warning' });
    expect(Messages.has('shop_outOfStock')).toBe(true);
    expect(Messages.has('shop_unknown')).toBe(false);
    expect(Messages.has('toString')).toBe(false);
  });

  it.each([
    ['an invalid id', { notFound: { status: 404, flavor: 'error' } }, /message id/],
    ['a status out of range', { a_b: { status: 600, flavor: 'error' } }, /100 to 599/],
    ['a status that is not an integer', { a_b: { status: 404.5, flavor: 'error' } }, /100 to 599/],
    ['an unknown flavor', { a_b: { status: 404, flavor: 'ERROR' } }, /flavor/],
    [
      'two fallbacks for one status',
      { a_b: { status: 404, flavor: 'error', fallback: true }, a_c: { status: 404, flavor: 'error', fallback: true } },
      /"a_b" and "a_c"/,
    ],
  ])('throws for %s', (_, specs, error) => {
    expect(() => defineMessages(specs as never)).toThrow(error);
  });

  it('allows two messages with one status if only one is the fallback', () => {
    const definition = defineMessages({
      a_b: { status: 404, flavor: 'error', fallback: true },
      a_c: { status: 404, flavor: 'error' },
    });
    expect(definition.fallback(404)).toBe('a_b');
  });
});

describe('create', () => {
  it('creates plain data with the status and flavor of the spec', () => {
    expect(Messages.create('common_notFound')).toEqual({ id: 'common_notFound', status: 404, flavor: 'error' });
  });

  it('adds values, source and path', () => {
    const message = Messages.create('common_badRequest', {
      values: { part: 'title' },
      source: 'search',
      path: ['title'],
    });
    expect(message).toEqual({
      id: 'common_badRequest',
      status: 400,
      flavor: 'error',
      values: { part: 'title' },
      source: 'search',
      path: ['title'],
    });
    expect(MessageSchema.parse(message)).toEqual(message);
  });

  it('leaves out options that are not given, and keeps empty ones', () => {
    expect(Object.keys(Messages.create('common_notFound', {}))).toEqual(['id', 'status', 'flavor']);
    expect(Messages.create('common_notFound', { source: '', path: [] })).toMatchObject({ source: '', path: [] });
  });
});

describe('error', () => {
  it('creates a MessageError with the message', () => {
    const error = Messages.error('common_notFound', { path: ['id'] });
    expect(error).toBeInstanceOf(MessageError);
    expect(error.messages).toEqual([{ id: 'common_notFound', status: 404, flavor: 'error', path: ['id'] }]);
    expect(isRejection(error)).toBe(true);
  });

  it('keeps a cause', () => {
    const cause = new Error('timeout');
    expect(Messages.error('common_serverError', { cause }).cause).toBe(cause);
    expect(Messages.error('common_serverError')).not.toHaveProperty('cause');
  });
});

describe('result', () => {
  it('creates a result with the message and the content', () => {
    expect(Messages.result('common_success', { title: 'Sam' })).toEqual({
      messages: [{ id: 'common_success', status: 200, flavor: 'success' }],
      content: { title: 'Sam' },
    });
  });

  it('leaves out missing content and keeps falsy content', () => {
    expect(Messages.result('common_notFound')).not.toHaveProperty('content');
    expect(Messages.result('common_success', 0).content).toBe(0);
  });
});

describe('fallback', () => {
  it('uses the exact status, then its hundred', () => {
    expect(Messages.fallback(404)).toBe('common_notFound');
    expect(Messages.fallback(413)).toBe('common_badRequest');
    expect(Messages.fallback(503)).toBe('common_serverError');
    expect(Messages.fallback(206)).toBe('common_success');
  });

  it('has none for a hundred without a fallback', () => {
    expect(Messages.fallback(301)).toBeUndefined();
  });
});

describe('summarize', () => {
  const success = Messages.create('common_success');
  const info = Messages.create('common_noContent');
  const notFound = Messages.create('common_notFound');
  const failed = Messages.create('shop_failed');
  const ids = { success: 'common_success', partial: 'common_partialContent', failure: 'shop_failed' } as const;

  it('gives success if all messages are successes', () => {
    expect(Messages.summarize({ messages: [success, info] }, ids).messages).toEqual([success]);
  });

  it('gives failure if all fail', () => {
    expect(Messages.summarize({ messages: [notFound, notFound] }, ids).messages).toEqual([failed]);
  });

  it('gives partial if all fail and there is no failure', () => {
    const messages = Messages.summarize(
      { messages: [notFound] },
      { success: 'common_success', partial: 'common_partialContent' },
    ).messages;
    expect(messages.map(({ id }) => id)).toEqual(['common_partialContent']);
  });

  it('gives partial if some fail', () => {
    expect(Messages.summarize({ messages: [success, notFound] }, ids).messages.map(({ id }) => id)).toEqual([
      'common_partialContent',
    ]);
  });

  it('keeps the failing messages if only success is given', () => {
    const result = { messages: [success, notFound, info, failed] };
    expect(Messages.summarize(result, { success: 'common_success' }).messages).toEqual([notFound, failed]);
  });

  it('uses common_success and common_serverError by default', () => {
    expect(Messages.summarize({ messages: [info] }).messages.map(({ id }) => id)).toEqual(['common_success']);
    expect(Messages.summarize({ messages: [success, notFound] }).messages.map(({ id }) => id)).toEqual([
      'common_serverError',
    ]);
  });

  it('keeps the content, and a result that has not started', () => {
    expect(Messages.summarize({ messages: [success], content: [1, 2] }).content).toEqual([1, 2]);
    const empty = { messages: [] };
    expect(Messages.summarize(empty)).toBe(empty);
  });

  it('throws if a default id is not defined', () => {
    const shop = defineMessages({ shop_done: { status: 200, flavor: 'success' } });
    expect(() => shop.summarize({ messages: [success] })).toThrow(TypeError);
  });
});
