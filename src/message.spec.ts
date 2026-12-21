import { describe, expect, it } from 'vitest';
import { Message, type MessageData, MessageSchema } from './index.js';

const notFound: MessageData = { id: 'common_notFound', status: 404, flavor: 'error' };

describe('MessageSchema', () => {
  it('accepts a message with every field', () => {
    const message = {
      id: 'contentManagement_badPayload',
      status: 400,
      flavor: 'error',
      values: { part: 'title', count: 2 },
      source: 'search',
      path: ['title', 0],
    };
    expect(MessageSchema.parse(message)).toEqual(message);
  });

  it('reads a plain id as its text form', () => {
    const message = MessageSchema.parse({ ...notFound, id: { domain: 'common', key: 'notFound' } });
    expect(message).toEqual(notFound);
  });

  it.each([
    ['an id without a domain', { id: 'notFound' }],
    ['an id with three parts', { id: 'a_b_c' }],
    ['an id that starts with a digit', { id: 'common_1st' }],
    ['a status below 100', { status: 99 }],
    ['a status above 599', { status: 600 }],
    ['a status that is not an integer', { status: 404.5 }],
    ['an unknown flavor', { flavor: 'fatal' }],
    ['the upper-case flavor of the old code', { flavor: 'ERROR' }],
    ['a value that is an object', { values: { part: { name: 'title' } } }],
    ['a path with a fraction', { path: [0.5] }],
  ])('rejects %s', (_, change) => {
    expect(MessageSchema.safeParse({ ...notFound, ...change }).success).toBe(false);
  });

  it('keeps 0 and empty strings in the values', () => {
    const message = { ...notFound, values: { count: 0, part: '' }, source: '', path: [] };
    expect(MessageSchema.parse(message)).toEqual(message);
  });
});

describe('Message', () => {
  it('checks raw data in the constructor', () => {
    expect(new Message(notFound).data).toEqual(notFound);
    expect(() => new Message({ ...notFound, status: 0 })).toThrow();
  });

  it('gives equal data back through toJSON', () => {
    const message = new Message({ ...notFound, path: ['title'] });
    expect(new Message(message.toJSON()).data).toEqual(message.data);
    expect(JSON.parse(JSON.stringify(message))).toEqual(message.data);
  });

  it('keeps nested values plain', () => {
    const { data } = new Message({ ...notFound, values: { part: 'title' }, path: ['title'] });
    expect(Object.getPrototypeOf(data.values)).toBe(Object.prototype);
    expect(Array.isArray(data.path)).toBe(true);
  });

  it.each([
    ['success', true],
    ['info', true],
    ['warning', false],
    ['error', false],
  ] as const)('reads success from the flavor %s', (flavor, success) => {
    expect(Message.isSuccess({ ...notFound, flavor })).toBe(success);
  });

  it('never reads success from the status', () => {
    expect(Message.isSuccess({ id: 'common_success', status: 500, flavor: 'success' })).toBe(true);
    expect(Message.isSuccess({ id: 'common_serverError', status: 200, flavor: 'error' })).toBe(false);
  });

  it.each([
    [399, false],
    [400, true],
    [404, true],
    [499, true],
    [500, false],
  ])('treats the status %i as a rejection: %s', (status, rejection) => {
    expect(Message.isRejection({ ...notFound, status })).toBe(rejection);
  });

  it('has the tools on instances', () => {
    const message = new Message(notFound);
    expect(message.isSuccess()).toBe(false);
    expect(message.isRejection()).toBe(true);
  });

  it('works as a callback without an instance', () => {
    const messages: MessageData[] = [notFound, { id: 'common_success', status: 200, flavor: 'success' }];
    expect(messages.filter(Message.isSuccess).map(({ id }) => id)).toEqual(['common_success']);
  });
});
