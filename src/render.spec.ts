import { defineId } from 'olo-id';
import { defineLocales, oloteoLocales } from 'olo-locale';
import { createLogger, memoryOutput } from 'olo-logger';
import { createPhrases, oloteoPhrases, type Phrases, PhraseText } from 'olo-phrases';
import { defineRichText, type RichTextElement } from 'olo-rich-text';
import { dialect } from 'olo-rich-text/dialect';
import { html } from 'olo-rich-text/html';
import { plain } from 'olo-rich-text/plain';
import { describe, expect, it } from 'vitest';
import {
  defineMessages,
  Message,
  type MessageData,
  type MessageElement,
  MessageText,
  messageExtension,
  renderMessage,
  renderResult,
} from './index.js';

class AppLocale extends defineLocales(oloteoLocales) {}

const Messages = defineMessages({
  common_success: { status: 200, flavor: 'success', fallback: true },
  common_badRequest: { status: 400, flavor: 'error', fallback: true },
  common_notFound: { status: 404, flavor: 'error', fallback: true },
  contentManagement_badPayload: { status: 400, flavor: 'error' },
  shop_tooLarge: { status: 413, flavor: 'error' },
  shop_gone: { status: 410, flavor: 'error' },
  shop_moved: { status: 308, flavor: 'success' },
  shop_leftover: { status: 400, flavor: 'error' },
  shop_unlabelled: { status: 400, flavor: 'error' },
  shop_long: { status: 200, flavor: 'info' },
});

const shop = (locale: string, phrases: Record<string, string>) => ({ domain: 'shop', locale, phrases });

const catalogues = [
  ...oloteoPhrases,
  shop('en-GB', {
    gone: 'The item is gone.',
    leftover: 'The [missing term](shop_term){.embed} is missing.',
    unlabelled: 'Nothing[](shop_term){.embed} here.',
    long: '::: section\nFirst paragraph.\n\nSecond paragraph.\n:::',
  }),
  shop('de-DE', { gone: 'Der Artikel ist weg.' }),
];

const setup = () => {
  const output = memoryOutput();
  const logger = createLogger({ app: 'test', outputs: [output] });
  const phrases = createPhrases({ locales: AppLocale, catalogues, logger });
  return { phrases, records: output.records };
};

const { phrases } = setup();
const toText = MessageText.exporter(plain);
const render = (message: MessageData, locale = 'en-GB') =>
  renderMessage(message, { phrases, locale, definition: Messages });

describe('renderMessage', () => {
  it('renders the text with every field of the message', () => {
    const message = Messages.create('contentManagement_badPayload', {
      values: { part: 'The title' },
      source: 'search',
      path: ['title'],
    });
    const element = render(message);
    expect(element).toMatchObject({
      type: 'group',
      role: 'message',
      id: 'contentManagement_badPayload',
      classification: ['error'],
      status: 400,
      values: { part: 'The title' },
      source: 'search',
      path: ['title'],
      lang: 'en-GB',
    });
    expect(toText(element)).toBe('The title of the content of your request does not comply with the specifications.');
    expect(MessageText.schema.parse(element)).toEqual(element);
  });

  it('renders in the locale of the request, and sets lang to the locale the text was found in', () => {
    const message = Messages.create('common_notFound');
    expect(toText(render(message, 'de-DE'))).toBe('Der gewünschte Inhalt ist nicht vorhanden.');
    const element = renderMessage(message, { phrases, locale: ['de-CH', 'de-DE'], definition: Messages });
    expect(element.lang).toBe('de-DE');
    expect(render(Messages.create('shop_gone'), 'fr-FR').lang).not.toBe('fr-FR');
  });

  it('puts the paragraphs of a section into the element', () => {
    const element = render(Messages.create('shop_long'));
    expect(element.content).toEqual([
      { type: 'text', role: 'paragraph', content: 'First paragraph.' },
      { type: 'text', role: 'paragraph', content: 'Second paragraph.' },
    ]);
  });

  describe('without a text', () => {
    it('uses the fallback for the status, and records the missing phrase', () => {
      const { phrases, records } = setup();
      const element = renderMessage(Messages.create('shop_tooLarge'), { phrases, definition: Messages });
      expect(element.id).toBe('shop_tooLarge');
      expect(element.status).toBe(413);
      expect(toText(element)).toBe(
        'Some parameters of your request do not match the specifications. Please check your entries.',
      );
      expect(records.some((record) => record.operation === 'phrases.missing')).toBe(true);
    });

    it('uses the exact status before its hundred', () => {
      const missing = { id: 'shop_missing', status: 404, flavor: 'error' } as const;
      expect(toText(render(missing))).toBe('The requested content is not available.');
      const large = { id: 'shop_tooLarge', status: 413, flavor: 'error' } as const;
      expect(toText(render(large))).toContain('Some parameters');
    });

    it('has no content if there is no fallback either', () => {
      const element = render({ id: 'shop_nothing', status: 308, flavor: 'success' });
      expect(element).toEqual({
        type: 'group',
        role: 'message',
        id: 'shop_nothing',
        classification: ['success'],
        status: 308,
      });
      expect(MessageText.schema.safeParse(element).success).toBe(true);
    });

    it('has no content without a definition', () => {
      expect(renderMessage({ id: 'shop_nothing', status: 404, flavor: 'error' }, { phrases })).not.toHaveProperty(
        'content',
      );
    });

    it('never throws, even if the store does', () => {
      const broken: Phrases = {
        ...phrases,
        get: () => {
          throw new Error('broken');
        },
      };
      const element = renderMessage(Messages.create('common_notFound'), { phrases: broken, definition: Messages });
      expect(element).toMatchObject({ id: 'common_notFound', status: 404 });
      expect(element).not.toHaveProperty('content');
    });
  });

  describe('leftover placeholders', () => {
    it('become their label as text', () => {
      const element = render(Messages.create('shop_leftover'));
      expect(toText(element)).toBe('The missing term is missing.');
      expect(JSON.stringify(element)).not.toContain('placeholder');
    });

    it('are removed without a label', () => {
      expect(toText(render(Messages.create('shop_unlabelled')))).toBe('Nothing here.');
    });

    it('include substitutes without a value', () => {
      const element = render(Messages.create('contentManagement_badPayload'));
      expect(toText(element)).toBe('Part of the content of your request does not comply with the specifications.');
      expect(JSON.stringify(element)).not.toContain('placeholder');
    });
  });
});

describe('renderResult', () => {
  it('renders every message and keeps the content', () => {
    const content = { title: 'Sam' };
    const rendered = renderResult(
      { messages: [Messages.create('common_success'), Messages.create('common_notFound')], content },
      { phrases, definition: Messages },
    );
    expect(rendered.messages.map(({ id }) => id)).toEqual(['common_success', 'common_notFound']);
    expect(rendered.messages.every((message) => messageExtension.is(message))).toBe(true);
    expect(rendered.content).toBe(content);
  });
});

describe('the round trip', () => {
  class EntityId extends defineId({ keys: [['id'], ['universe', 'name']] }) {}
  const EntityText = defineRichText({
    id: EntityId,
    rels: ['grade'],
    parts: ['title'],
    extensions: [messageExtension],
  });

  const message: MessageData = {
    id: 'contentManagement_badPayload',
    status: 400,
    flavor: 'error',
    values: { part: 'The title', count: 2 },
    source: 'search',
    path: ['title', 'de-DE', 0],
  };

  const text = EntityText.schema.parse({
    role: 'section',
    lang: 'en-GB',
    content: [
      { role: 'heading', content: 'Sam' },
      { type: 'placeholder', classification: ['boxed'], content: { uri: 'lotr/sam', rel: 'grade' } },
    ],
  });

  const enriched = () => {
    const [request] = EntityText.requests(text);
    if (!request) throw new Error('No request');
    const element = render(message, 'de-DE') as unknown as RichTextElement<never>;
    return EntityText.enrich(text, new Map([[request.key, element]]));
  };

  const find = (root: unknown): MessageElement => {
    const parsed = EntityText.schema.parse(root);
    const found = parsed.type === 'group' ? parsed.content?.find((child) => messageExtension.is(child)) : undefined;
    if (!found || !messageExtension.is(found)) throw new Error('No message element');
    return found as MessageElement;
  };

  it('keeps every field after enrich, which adds the origin and the classification', () => {
    const element = find(enriched());
    expect(Message.fromElement(element)).toEqual(message);
    expect(element).toMatchObject({ origin: 'lotr/sam', lang: 'de-DE' });
    expect(element.classification).toEqual(['boxed', 'error']);
  });

  it.each([
    ['the dialect', EntityText.exporter(dialect), EntityText.importer(dialect)],
    ['HTML', EntityText.exporter(html), EntityText.importer(html)],
  ] as const)('keeps every field through %s', (_, exporter, importer) => {
    const before = enriched();
    const after = importer(exporter(before));
    expect(Message.fromElement(find(after))).toEqual(message);
    expect(EntityText.toCanonical(EntityText.schema.parse(after))).toEqual(EntityText.toCanonical(before));
  });

  it('is rejected by a definition without the extension', () => {
    const Without = defineRichText({ id: EntityId, rels: ['grade'], parts: ['title'] });
    expect(Without.schema.safeParse(enriched()).success).toBe(false);
    expect(PhraseText.schema.safeParse(render(message)).success).toBe(false);
  });
});
