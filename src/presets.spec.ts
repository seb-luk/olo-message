import { defineLocales, oloteoLocales } from 'olo-locale';
import { createPhrases, oloteoPhrases } from 'olo-phrases';
import { describe, expect, it } from 'vitest';
import { defineMessages, type MessageSpec, oloteoMessages, validationMessages, validationPhrases } from './index.js';

class AppLocale extends defineLocales(oloteoLocales) {}

const phrases = createPhrases({
  locales: AppLocale,
  catalogues: [...oloteoPhrases, ...validationPhrases],
  fallbackDomain: false,
});

const specs: [string, MessageSpec][] = Object.entries(oloteoMessages);

describe('oloteoMessages', () => {
  it('is a valid definition', () => {
    expect(() => defineMessages(oloteoMessages)).not.toThrow();
  });

  it.each(['en-GB', 'de-DE'])('has a phrase for every id in %s', (locale) => {
    const missing = specs.map(([id]) => id).filter((id) => !phrases.has(id, { locale }));
    expect(missing).toEqual([]);
  });

  it('contains the validation messages', () => {
    expect(oloteoMessages).toMatchObject(validationMessages);
  });

  it('has the approved status changes', () => {
    expect(oloteoMessages.common_substituted.status).toBe(200);
    expect(oloteoMessages.common_noChangesRequired.status).toBe(200);
    expect(oloteoMessages.common_toBigPayload.status).toBe(413);
    expect(oloteoMessages.contentManagement_wrongFiletype.status).toBe(415);
    expect(oloteoMessages.frontend_serverNotResponding.status).toBe(503);
    expect(oloteoMessages.common_toManyRequests.status).toBe(429);
    expect(oloteoMessages.common_bodyUnparsable.status).toBe(422);
  });

  it('has a fallback for every hundred that a message uses', () => {
    const Messages = defineMessages(oloteoMessages);
    for (const [id, { status }] of specs) {
      expect(Messages.fallback(status), id).toBeDefined();
    }
  });

  it('uses only real HTTP statuses', () => {
    const statuses = [200, 204, 206, 301, 400, 401, 403, 404, 409, 413, 415, 422, 429, 500, 503];
    for (const [id, { status }] of specs) expect(statuses, id).toContain(status);
  });
});

describe('validationMessages', () => {
  it('all have the status 400 and the flavor error', () => {
    for (const spec of Object.values(validationMessages)) expect(spec).toEqual({ status: 400, flavor: 'error' });
  });
});
