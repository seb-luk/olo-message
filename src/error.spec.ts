import { createLogger, memoryOutput } from 'olo-logger';
import { describe, expect, it } from 'vitest';
import { isMessageError, isRejection, type MessageData, MessageError } from './index.js';

const notFound: MessageData = { id: 'common_notFound', status: 404, flavor: 'error' };
const badRequest: MessageData = { id: 'common_badRequest', status: 400, flavor: 'error' };
const serverError: MessageData = { id: 'common_serverError', status: 500, flavor: 'error' };

/** An error as another copy of the package would create it. */
const foreign = (messages: readonly MessageData[]) => {
  const error = new Error(messages.map(({ id }) => id).join(','));
  return Object.assign(error, { name: 'MessageError', messages, [Symbol.for('olo-message.MessageError')]: true });
};

describe('MessageError', () => {
  it('is an Error with the ids as its message', () => {
    const error = new MessageError([notFound, badRequest]);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('MessageError');
    expect(error.message).toBe('common_notFound,common_badRequest');
    expect(error.messages).toEqual([notFound, badRequest]);
  });

  it('keeps a cause', () => {
    const cause = new Error('socket closed');
    expect(new MessageError([serverError], { cause }).cause).toBe(cause);
  });

  it('describes itself for the logger', () => {
    const json = new MessageError([notFound, serverError]).toJSON();
    expect(json).toEqual({
      name: 'MessageError',
      message: 'common_notFound,common_serverError',
      code: '404',
      messages: [notFound, serverError],
      stack: expect.any(String),
    });
  });

  it('has no code without messages', () => {
    expect(new MessageError([]).toJSON()).not.toHaveProperty('code');
  });
});

describe('isMessageError', () => {
  it('recognises errors of this copy and of others', () => {
    expect(isMessageError(new MessageError([notFound]))).toBe(true);
    expect(isMessageError(foreign([notFound]))).toBe(true);
  });

  it.each([
    ['an Error', new Error('common_notFound')],
    ['an Error named MessageError', Object.assign(new Error(), { name: 'MessageError', messages: [notFound] })],
    ['a plain message', notFound],
    ['null', null],
    ['a string', 'MessageError'],
  ])('rejects %s', (_, value) => {
    expect(isMessageError(value)).toBe(false);
  });
});

describe('isRejection', () => {
  it.each([
    ['only 4xx statuses', [notFound, badRequest], true],
    ['one 5xx status', [notFound, serverError], false],
    ['no messages', [], false],
  ] as const)('is %s', (_, messages, expected) => {
    expect(isRejection(new MessageError(messages))).toBe(expected);
    expect(isRejection(foreign(messages))).toBe(expected);
  });

  it('is false for other values', () => {
    expect(isRejection(new Error('common_notFound'))).toBe(false);
    expect(isRejection(undefined)).toBe(false);
  });
});

describe('with olo-logger', () => {
  const setup = () => {
    const output = memoryOutput();
    const logger = createLogger({ app: 'test', outputs: [output], isRejection });
    return { logger, records: output.records };
  };

  it('records a rejection as rejected, with warn', () => {
    const { logger, records } = setup();
    expect(() =>
      logger.run('entity.load', () => {
        throw new MessageError([notFound]);
      }),
    ).toThrow(MessageError);
    expect(records[0]).toMatchObject({
      level: 'warn',
      outcome: 'rejected',
      result: { name: 'MessageError', message: 'common_notFound', code: '404', messages: [notFound] },
    });
  });

  it('records other errors as failed, with error', () => {
    const { logger, records } = setup();
    for (const error of [new MessageError([serverError]), new Error('boom')]) {
      expect(() =>
        logger.run('entity.save', () => {
          throw error;
        }),
      ).toThrow();
    }
    expect(records.map(({ level, outcome }) => [level, outcome])).toEqual([
      ['error', 'failed'],
      ['error', 'failed'],
    ]);
    expect(records[0]?.result).toMatchObject({ code: '500', stack: expect.any(String) });
  });
});
