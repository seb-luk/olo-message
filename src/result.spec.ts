import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { type MessageData, Result, type ResultData, ResultSchema } from './index.js';

const success: MessageData = { id: 'common_success', status: 200, flavor: 'success' };
const info: MessageData = { id: 'common_noContent', status: 204, flavor: 'info' };
const notFound: MessageData = { id: 'common_notFound', status: 404, flavor: 'error' };
const partial: MessageData = { id: 'common_partialContent', status: 206, flavor: 'warning' };

describe('ResultSchema', () => {
  it('checks the content with its schema', () => {
    const schema = ResultSchema(z.object({ title: z.string() }));
    expect(schema.parse({ messages: [success], content: { title: 'Sam' } })).toEqual({
      messages: [success],
      content: { title: 'Sam' },
    });
    expect(schema.safeParse({ messages: [success], content: { title: 1 } }).success).toBe(false);
  });

  it('allows a result without content', () => {
    expect(ResultSchema(z.string()).parse({ messages: [notFound] })).toEqual({ messages: [notFound] });
  });

  it('leaves the content unchecked without a schema', () => {
    const result = { messages: [], content: new Map() };
    expect(ResultSchema().parse(result).content).toBe(result.content);
  });

  it('checks the messages', () => {
    expect(ResultSchema().safeParse({ messages: [{ ...success, status: 0 }] }).success).toBe(false);
    expect(ResultSchema().safeParse({ content: 1 }).success).toBe(false);
  });

  it('survives JSON', () => {
    const result: ResultData<{ title: string }> = { messages: [success], content: { title: 'Sam' } };
    expect(ResultSchema(z.object({ title: z.string() })).parse(JSON.parse(JSON.stringify(result)))).toEqual(result);
  });
});

describe('Result.isSuccess', () => {
  it.each([
    ['all successes', [success, info], true],
    ['one failure', [success, notFound], false],
    ['a warning', [partial], false],
    ['no messages: it has not started', [], false],
  ] as const)('is %s', (_, messages, expected) => {
    expect(Result.isSuccess({ messages })).toBe(expected);
  });
});

describe('Result.status', () => {
  it('is the status of the first message that is not a success', () => {
    expect(Result.status({ messages: [success, partial, notFound] })).toBe(206);
  });

  it('is the status of the first message if all are successes', () => {
    expect(Result.status({ messages: [info, success] })).toBe(204);
  });

  it('is 503 without messages', () => {
    expect(Result.status({ messages: [] })).toBe(503);
  });
});

describe('Result.all', () => {
  const a: ResultData<string> = { messages: [success], content: 'a' };
  const b: ResultData<number> = { messages: [notFound, partial] };
  const c: ResultData<boolean> = { messages: [info], content: false };

  it('joins an array of results, keeping the order of the messages and the positions of the contents', () => {
    const joined = Result.all([a, b, c]);
    expectTypeOf(joined.content).toEqualTypeOf<
      [string | undefined, number | undefined, boolean | undefined] | undefined
    >();
    expect(joined).toEqual({ messages: [success, notFound, partial, info], content: ['a', undefined, false] });
  });

  it('joins an object of results, with the same keys', () => {
    const joined = Result.all({ user: a, orders: b });
    expectTypeOf(joined.content).toEqualTypeOf<{ user: string | undefined; orders: number | undefined } | undefined>();
    expect(joined).toEqual({ messages: [success, notFound, partial], content: { user: 'a', orders: undefined } });
  });

  it('gives a result that has not started without results', () => {
    const joined = Result.all([]);
    expect(joined.messages).toEqual([]);
    expect(Result.isSuccess(joined)).toBe(false);
    expect(Result.status(joined)).toBe(503);
  });
});

describe('Result.concat', () => {
  it('adds messages after its own and keeps the content', () => {
    const content = { title: 'Sam' };
    const result = Result.concat({ messages: [success], content }, [partial]);
    expect(result.messages).toEqual([success, partial]);
    expect(result.content).toBe(content);
  });

  it('does not add a content', () => {
    expect(Result.concat({ messages: [] }, [notFound])).toEqual({ messages: [notFound] });
  });
});
