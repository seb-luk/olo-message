import type { CatalogueSource } from 'olo-phrases';
import type { MessageSpec } from './define.js';

/**
 * The messages of `fromZod`, all with the status 400 and the flavor `error`. Their texts are `validationPhrases`. A
 * plain literal, so that bundlers drop it if it isn't used.
 */
export const validationMessages = {
  validation_invalid: { status: 400, flavor: 'error' },
  validation_missing: { status: 400, flavor: 'error' },
  validation_invalidType: { status: 400, flavor: 'error' },
  validation_tooShort: { status: 400, flavor: 'error' },
  validation_tooLong: { status: 400, flavor: 'error' },
  validation_wrongLength: { status: 400, flavor: 'error' },
  validation_tooFew: { status: 400, flavor: 'error' },
  validation_tooMany: { status: 400, flavor: 'error' },
  validation_wrongCount: { status: 400, flavor: 'error' },
  validation_tooSmall: { status: 400, flavor: 'error' },
  validation_tooLarge: { status: 400, flavor: 'error' },
  validation_invalidFormat: { status: 400, flavor: 'error' },
  validation_notMultipleOf: { status: 400, flavor: 'error' },
  validation_invalidValue: { status: 400, flavor: 'error' },
  validation_unknownKeys: { status: 400, flavor: 'error' },
} as const satisfies Record<string, MessageSpec>;

/**
 * The messages of the old Oloteo apps, with the validation messages: the ids of the old `MessageKey`, with the code
 * and flavor of the old message files. `common_forbidden` and `common_unsupportedMediaType` are new. Their texts are
 * `oloteoPhrases` of `olo-phrases` and `validationPhrases`. A plain literal, so that bundlers drop it if it isn't used.
 *
 * @example
 * export const Messages = defineMessages({ ...oloteoMessages, shop_outOfStock: { status: 409, flavor: 'warning' } });
 */
export const oloteoMessages = {
  common_success: { status: 200, flavor: 'success', fallback: true },
  common_noContent: { status: 204, flavor: 'success', fallback: true },
  common_partialContent: { status: 206, flavor: 'warning', fallback: true },
  // The old code was 250, which isn't an HTTP status.
  common_substituted: { status: 200, flavor: 'success' },
  // The old code was 304, but a 304 has no body, so the old code already sent 200.
  common_noChangesRequired: { status: 200, flavor: 'success' },
  common_moved: { status: 301, flavor: 'success', fallback: true },
  common_badRequest: { status: 400, flavor: 'error', fallback: true },
  common_notAuthorized: { status: 401, flavor: 'warning', fallback: true },
  common_forbidden: { status: 403, flavor: 'warning', fallback: true },
  common_notFound: { status: 404, flavor: 'error', fallback: true },
  common_toBigPayload: { status: 413, flavor: 'error', fallback: true },
  common_unsupportedMediaType: { status: 415, flavor: 'error', fallback: true },
  common_bodyUnparsable: { status: 422, flavor: 'error', fallback: true },
  common_toManyRequests: { status: 429, flavor: 'error', fallback: true },
  common_serverError: { status: 500, flavor: 'error', fallback: true },
  common_serviceUnavailable: { status: 503, flavor: 'error', fallback: true },
  contentManagement_found: { status: 200, flavor: 'success' },
  contentManagement_saved: { status: 200, flavor: 'success' },
  contentManagement_deleted: { status: 200, flavor: 'success' },
  contentManagement_partialContentSaved: { status: 206, flavor: 'warning' },
  contentManagement_badPayload: { status: 400, flavor: 'error' },
  contentManagement_idUnavailable: { status: 409, flavor: 'error' },
  contentManagement_illegalOperation: { status: 400, flavor: 'error' },
  contentManagement_missingLanguage: { status: 400, flavor: 'error' },
  contentManagement_namesUnavailable: { status: 400, flavor: 'error' },
  contentManagement_partNotSupported: { status: 400, flavor: 'error' },
  contentManagement_referencedContentNotFound: { status: 400, flavor: 'error' },
  contentManagement_requestTimeFuture: { status: 400, flavor: 'error' },
  contentManagement_requestTimeBeforeLastModification: { status: 400, flavor: 'error' },
  contentManagement_wrongPart: { status: 400, flavor: 'error' },
  contentManagement_languageNotAvailable: { status: 404, flavor: 'warning' },
  contentManagement_wrongFiletype: { status: 415, flavor: 'error' },
  contentManagement_dbError: { status: 500, flavor: 'error' },
  contentManagement_maxRecursions: { status: 500, flavor: 'error' },
  search_searchSuccess: { status: 200, flavor: 'success' },
  frontend_serverNotResponding: { status: 503, flavor: 'error' },
  ...validationMessages,
} as const satisfies Record<string, MessageSpec>;

/**
 * The texts of the validation messages, in `en-GB` and `de-DE`, for the phrase store of the app. A plain literal, so
 * that bundlers drop it if it isn't used.
 *
 * @example
 * const phrases = createPhrases({ locales: AppLocale, catalogues: [...oloteoPhrases, ...validationPhrases] });
 */
export const validationPhrases: readonly CatalogueSource[] = [
  {
    domain: 'validation',
    locale: 'en-GB',
    phrases: {
      character: {
        unmarked: ['character'],
        class: 'substantivum',
        declination: {
          nominativ: { singular: { neutrum: ['the', 'character'] }, plural: { neutrum: ['the', 'characters'] } },
        },
      },
      entry: {
        unmarked: ['entry'],
        class: 'substantivum',
        declination: {
          nominativ: { singular: { neutrum: ['the', 'entry'] }, plural: { neutrum: ['the', 'entries'] } },
        },
      },
      invalid: '[The input]{key=part} isn’t valid.',
      missing: '[The input]{key=part} is missing.',
      invalidType: '[The input]{key=part} must be of the type [type]{key=expected}.',
      tooShort:
        '[The input]{key=part} must have at least [n]{key=count} [characters](validation_character){.embed selector="count"}.',
      tooLong:
        '[The input]{key=part} must have at most [n]{key=count} [characters](validation_character){.embed selector="count"}.',
      wrongLength:
        '[The input]{key=part} must have exactly [n]{key=count} [characters](validation_character){.embed selector="count"}.',
      tooFew:
        '[The input]{key=part} must have at least [n]{key=count} [entries](validation_entry){.embed selector="count"}.',
      tooMany:
        '[The input]{key=part} must have at most [n]{key=count} [entries](validation_entry){.embed selector="count"}.',
      wrongCount:
        '[The input]{key=part} must have exactly [n]{key=count} [entries](validation_entry){.embed selector="count"}.',
      tooSmall: '[The input]{key=part} must be at least [minimum]{key=minimum}.',
      tooLarge: '[The input]{key=part} must be at most [maximum]{key=maximum}.',
      invalidFormat: '[The input]{key=part} isn’t a valid [format]{key=format}.',
      notMultipleOf: '[The input]{key=part} must be a multiple of [divisor]{key=divisor}.',
      invalidValue: '[The input]{key=part} must be one of: [options]{key=options}.',
      unknownKeys: '[The input]{key=part} has fields that aren’t allowed: [keys]{key=keys}.',
    },
  },
  {
    domain: 'validation',
    locale: 'de-DE',
    phrases: {
      character: {
        unmarked: ['Zeichen'],
        class: 'substantivum',
        declination: {
          nominativ: { singular: { neutrum: ['das', 'Zeichen'] }, plural: { neutrum: ['die', 'Zeichen'] } },
        },
      },
      entry: {
        unmarked: ['Eintrag'],
        class: 'substantivum',
        declination: {
          nominativ: { singular: { masculinum: ['der', 'Eintrag'] }, plural: { masculinum: ['die', 'Einträge'] } },
        },
      },
      invalid: '[Die Eingabe]{key=part} ist ungültig.',
      missing: '[Die Eingabe]{key=part} fehlt.',
      invalidType: '[Die Eingabe]{key=part} muss vom Typ [Typ]{key=expected} sein.',
      tooShort:
        '[Die Eingabe]{key=part} muss mindestens [n]{key=count} [Zeichen](validation_character){.embed selector="count"} haben.',
      tooLong:
        '[Die Eingabe]{key=part} darf höchstens [n]{key=count} [Zeichen](validation_character){.embed selector="count"} haben.',
      wrongLength:
        '[Die Eingabe]{key=part} muss genau [n]{key=count} [Zeichen](validation_character){.embed selector="count"} haben.',
      tooFew:
        '[Die Eingabe]{key=part} muss mindestens [n]{key=count} [Einträge](validation_entry){.embed selector="count"} haben.',
      tooMany:
        '[Die Eingabe]{key=part} darf höchstens [n]{key=count} [Einträge](validation_entry){.embed selector="count"} haben.',
      wrongCount:
        '[Die Eingabe]{key=part} muss genau [n]{key=count} [Einträge](validation_entry){.embed selector="count"} haben.',
      tooSmall: '[Die Eingabe]{key=part} muss mindestens [Minimum]{key=minimum} sein.',
      tooLarge: '[Die Eingabe]{key=part} darf höchstens [Maximum]{key=maximum} sein.',
      invalidFormat: '[Die Eingabe]{key=part} ist kein gültiges Format: [Format]{key=format}.',
      notMultipleOf: '[Die Eingabe]{key=part} muss ein Vielfaches von [Teiler]{key=divisor} sein.',
      invalidValue: '[Die Eingabe]{key=part} muss einer dieser Werte sein: [Werte]{key=options}.',
      unknownKeys: '[Die Eingabe]{key=part} hat Felder, die nicht erlaubt sind: [Felder]{key=keys}.',
    },
  },
];
