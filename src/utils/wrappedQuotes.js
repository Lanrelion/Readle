/**
 * Pure helpers for laying out and paginating Wrapped quote slides.
 * Guarantees no quote is ever truncated, ellipsized, or dropped.
 */

export const QUOTE_LAYOUT = {
  maxFontSize: 56,
  minFontSize: 30,
  // Conservative character budget that fits comfortably inside the 1080×1920
  // safe zone (952px wide × ~980px quote body height) at minFontSize (30px).
  maxCharsPerSlide: 560,
  fontTiers: [
    { maxChars: 90, fontSize: 56 },
    { maxChars: 170, fontSize: 48 },
    { maxChars: 280, fontSize: 40 },
    { maxChars: 420, fontSize: 34 },
    { maxChars: Infinity, fontSize: 30 },
  ],
};

/**
 * Pick a legible serif font size for a quote chunk within [minFontSize, maxFontSize].
 */
export function getQuoteFontSize(text) {
  const len = String(text || '').trim().length;
  for (const tier of QUOTE_LAYOUT.fontTiers) {
    if (len <= tier.maxChars) return tier.fontSize;
  }
  return QUOTE_LAYOUT.minFontSize;
}

/**
 * Split text into chunks of at most `maxChars` without losing any words or characters
 * (whitespace between parts is trimmed cleanly). Prefers sentence boundaries, then
 * word boundaries; only splits a single oversized token as a last resort.
 */
export function splitQuoteText(rawText, maxChars = QUOTE_LAYOUT.maxCharsPerSlide) {
  const text = String(rawText || '').trim();
  if (!text) return [];
  if (text.length <= maxChars) return [text];

  const chunks = [];
  let remaining = text;

  while (remaining.length > maxChars) {
    const slice = remaining.slice(0, maxChars + 1);

    // 1. Prefer a sentence boundary in the back half of the chunk
    let splitAt = -1;
    const minSentenceIdx = Math.floor(maxChars * 0.45);
    const sentenceRegex = /[.!?]["'”’)]*\s+/g;
    let match;
    while ((match = sentenceRegex.exec(slice)) !== null) {
      const end = match.index + match[0].length;
      if (end >= minSentenceIdx && end <= maxChars + 1) {
        splitAt = end;
      }
    }

    // 2. Fall back to last whitespace boundary
    if (splitAt === -1) {
      const lastSpace = slice.lastIndexOf(' ');
      if (lastSpace > 0) {
        splitAt = lastSpace;
      } else {
        // 3. Single token longer than maxChars: hard-cut so we never loop infinitely
        splitAt = maxChars;
      }
    }

    const part = remaining.slice(0, splitAt).trim();
    if (part) chunks.push(part);
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

/**
 * Build the flat sequence of sub-slides for the quotes segment.
 * - 0 quotes -> a single `{ type: 'empty' }` slide.
 * - n quotes -> one `{ type: 'intro', count: n }` slide, followed by one or more
 *   `{ type: 'quote', ... }` slides per quote in the exact order provided.
 */
export function buildQuoteSlides(quotes = [], maxChars = QUOTE_LAYOUT.maxCharsPerSlide) {
  const list = Array.isArray(quotes) ? quotes : [];
  if (list.length === 0) {
    return [{ type: 'empty', key: 'quotes-empty' }];
  }

  const slides = [{ type: 'intro', key: 'quotes-intro', count: list.length }];

  list.forEach((quote, quoteIndex) => {
    const text = String(quote?.quoteText || '').trim();
    const parts = text.length > 0 ? splitQuoteText(text, maxChars) : [''];
    const totalParts = parts.length;

    parts.forEach((partText, partIndex) => {
      slides.push({
        type: 'quote',
        key: `quote-${quoteIndex}-part-${partIndex}`,
        quoteText: partText,
        bookTitle: quote?.bookTitle || '',
        bookAuthor: quote?.bookAuthor || '',
        pageNumber: quote?.pageNumber ?? null,
        partIndex,
        totalParts,
        quoteIndex,
        totalQuotes: list.length,
      });
    });
  });

  return slides;
}
