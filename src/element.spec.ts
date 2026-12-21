import { PhraseText } from 'olo-phrases';
import { describe, expect, it } from 'vitest';
import { Message, type MessageData, type MessageElement, MessageText, messageExtension } from './index.js';

const element: MessageElement = {
  type: 'group',
  role: 'message',
  id: 'common_notFound',
  classification: ['error'],
  status: 404,
  values: { part: 'title' },
  source: 'search',
  path: ['title', 0],
  lang: 'en-GB',
  content: [{ type: 'text', role: 'paragraph', content: 'The requested content is not available.' }],
};

describe('messageExtension', () => {
  it('has the role message, the type group and the flavors', () => {
    expect(messageExtension.role).toBe('message');
    expect(messageExtension.type).toBe('group');
    expect(messageExtension.classification).toEqual(['success', 'info', 'warning', 'error']);
    expect(Object.keys(messageExtension.properties)).toEqual(['id', 'status', 'values', 'source', 'path']);
  });
});

describe('MessageText', () => {
  it('accepts a message element and recognises it', () => {
    const parsed = MessageText.schema.parse(element);
    expect(parsed).toEqual(element);
    expect(messageExtension.is(parsed)).toBe(true);
  });

  it('writes the canonical form without the type', () => {
    expect(MessageText.toCanonical(element)).toMatchObject({ role: 'message', id: 'common_notFound' });
    expect(MessageText.toCanonical(element)).not.toHaveProperty('type');
  });

  it.each([
    ['no flavor', { classification: [] }],
    ['two flavors', { classification: ['error', 'warning'] }],
    ['no status', { status: undefined }],
    ['an invalid id', { id: 'notFound' }],
    ['a status out of range', { status: 99 }],
  ])('rejects an element with %s', (_, change) => {
    expect(MessageText.schema.safeParse({ ...element, ...change }).success).toBe(false);
  });

  it('allows other classifications next to the flavor', () => {
    expect(MessageText.schema.safeParse({ ...element, classification: ['boxed', 'error'] }).success).toBe(true);
  });

  it('is rejected by a definition without the extension', () => {
    expect(PhraseText.schema.safeParse(element).success).toBe(false);
  });
});

describe('Message.fromElement', () => {
  it('gives the message back', () => {
    const message: MessageData = {
      id: 'common_notFound',
      status: 404,
      flavor: 'error',
      values: { part: 'title' },
      source: 'search',
      path: ['title', 0],
    };
    expect(Message.fromElement(element)).toEqual(message);
  });

  it('takes the flavor from the classification that is a flavor', () => {
    const message = Message.fromElement({ ...element, classification: ['boxed', 'warning', 'wide'] });
    expect(message.flavor).toBe('warning');
  });

  it('leaves out the fields that the element does not have', () => {
    const { values: _, source: __, path: ___, ...bare } = element;
    expect(Message.fromElement(bare)).toEqual({ id: 'common_notFound', status: 404, flavor: 'error' });
  });
});
