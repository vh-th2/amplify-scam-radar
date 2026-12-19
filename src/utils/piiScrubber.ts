export interface RedactionSummary {
  emails: number;
  phones: number;
  urls: number;
  idsOrCards: number;
  handles: number;
  total: number;
}

export interface ScrubResult {
  scrubbedText: string;
  summary: RedactionSummary;
}

const PATTERNS = {
  email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  url: /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi,
  // Matches 13-19 digit card numbers, SA 13-digit IDs, or long account numbers (with optional spaces/dashes)
  idOrCard: /\b(?:\d[ -]?){11,18}\d\b/g,
  // Matches international (+27..., +81..., etc.) and local mobile numbers
  phone: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b/g,
  // Matches @usernames (Telegram/X/Instagram handles) while avoiding already-redacted tokens
  handle: /(^|[\s(])@([a-zA-Z0-9_]{3,32})\b/g,
};

export function scrubPii(rawInput: string): ScrubResult {
  const summary: RedactionSummary = {
    emails: 0,
    phones: 0,
    urls: 0,
    idsOrCards: 0,
    handles: 0,
    total: 0,
  };

  if (!rawInput.trim()) {
    return { scrubbedText: '', summary };
  }

  let text = rawInput;

  text = text.replace(PATTERNS.email, () => {
    summary.emails += 1;
    return '[REDACTED_EMAIL]';
  });

  text = text.replace(PATTERNS.url, () => {
    summary.urls += 1;
    return '[REDACTED_URL]';
  });

  text = text.replace(PATTERNS.idOrCard, () => {
    summary.idsOrCards += 1;
    return '[REDACTED_ID_OR_CARD]';
  });

  text = text.replace(PATTERNS.phone, () => {
    summary.phones += 1;
    return '[REDACTED_PHONE]';
  });

  text = text.replace(PATTERNS.handle, (_match, prefix: string) => {
    summary.handles += 1;
    return `${prefix}[REDACTED_HANDLE]`;
  });

  summary.total =
    summary.emails +
    summary.phones +
    summary.urls +
    summary.idsOrCards +
    summary.handles;

  return { scrubbedText: text, summary };
}
