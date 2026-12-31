const HTML_TAG_RE = /<\/?[a-z][a-z0-9]*(?:\s[^>]*)?>/i;
const HTML_TAG_GLOBAL_RE = /<\/?[a-z][a-z0-9]*(?:\s[^>]*)?>/gi;
const WORD_REPEAT_4_RE = /\b([\p{L}]{2,})(?:[\s,.;:-]+\1){3,}\b/iu;
const WORD_REPEAT_3_GLOBAL_RE = /\b([\p{L}\d]{2,})(?:[\s,.;:-]+\1){2,}\b/giu;
const PHRASE_REPEAT_3_RE = /\b([\p{L}]{2,}\s+[\p{L}]{2,})(?:[\s,.;:-]+\1){2,}\b/iu;
const PHRASE_REPEAT_3_GLOBAL_RE = /\b([\p{L}]{2,}\s+[\p{L}]{2,})(?:[\s,.;:-]+\1){2,}\b/giu;

/**
 * Detects LLM decoding loops (repeated words/phrases), injected HTML tags,
 * or absurdly long strings where a short label/tip is expected.
 */
export function hasDegenerateRepetition(raw: unknown, maxExpectedChars = 140): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.length > maxExpectedChars) return true;
  if (HTML_TAG_RE.test(trimmed)) return true;
  if (WORD_REPEAT_4_RE.test(trimmed)) return true;
  if (PHRASE_REPEAT_3_RE.test(trimmed)) return true;
  return false;
}

/**
 * Strips stray HTML tags, collapses degenerate repetitions, normalizes whitespace,
 * and cleanly caps text length so corrupted tokens never break the mobile UI.
 */
export function sanitizePlainText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;

  let cleaned = raw
    .replace(HTML_TAG_GLOBAL_RE, ' ')
    .replace(PHRASE_REPEAT_3_GLOBAL_RE, '$1')
    .replace(WORD_REPEAT_3_GLOBAL_RE, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return fallback;

  if (cleaned.length > maxLen) {
    const slice = cleaned.slice(0, maxLen);
    const lastSpace = slice.lastIndexOf(' ');
    const cut = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
    cleaned = cut.replace(/[\s,.;:!?-]+$/g, '').trim();
  }

  return cleaned || fallback;
}
