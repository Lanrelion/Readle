import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUOTE_LAYOUT,
  getQuoteFontSize,
  splitQuoteText,
  buildQuoteSlides,
} from '../src/utils/wrappedQuotes.js';

describe('wrappedQuotes', () => {
  it('returns a single empty slide when there are zero quotes', () => {
    const slides = buildQuoteSlides([]);
    assert.equal(slides.length, 1);
    assert.equal(slides[0].type, 'empty');
  });

  it('builds intro slide + one slide per quote in order, never dropping or truncating', () => {
    const quotes = [
      { quoteText: 'Fear is the mind-killer.', bookTitle: 'Dune', bookAuthor: 'Frank Herbert', pageNumber: 12 },
      { quoteText: 'It is only with the heart that one can see rightly.', bookTitle: 'The Little Prince', bookAuthor: 'Antoine de Saint-Exupéry', pageNumber: 64 },
      { quoteText: 'Still reading quote.', bookTitle: 'Piranesi', bookAuthor: 'Susanna Clarke', pageNumber: null },
    ];

    const slides = buildQuoteSlides(quotes);
    assert.equal(slides.length, 4);
    assert.equal(slides[0].type, 'intro');
    assert.equal(slides[0].count, 3);
    assert.deepEqual(
      slides.slice(1).map((s) => s.quoteText),
      quotes.map((q) => q.quoteText)
    );
    assert.equal(slides[3].bookTitle, 'Piranesi');
    assert.equal('personalNote' in slides[1], false);
  });

  it('auto-fits font size within legible bounds', () => {
    assert.equal(getQuoteFontSize('Short quote.'), QUOTE_LAYOUT.maxFontSize);
    assert.equal(getQuoteFontSize('A'.repeat(1200)), QUOTE_LAYOUT.minFontSize);
    assert.ok(getQuoteFontSize('A'.repeat(200)) >= QUOTE_LAYOUT.minFontSize);
    assert.ok(getQuoteFontSize('A'.repeat(200)) <= QUOTE_LAYOUT.maxFontSize);
  });

  it('splits very long quotes across consecutive slides without losing any text or ellipsizing', () => {
    const sentence = 'Books are a uniquely portable magic that stays with you long after the cover closes. ';
    const longText = sentence.repeat(18).trim(); // ~1500 chars

    const parts = splitQuoteText(longText, 400);
    assert.ok(parts.length >= 4);
    parts.forEach((p) => {
      assert.ok(p.length <= 400);
      assert.equal(p.includes('...'), false);
      assert.equal(p.includes('…'), false);
    });
    // Joining parts reproduces the exact original quote text
    assert.equal(parts.join(' '), longText);

    const slides = buildQuoteSlides(
      [{ quoteText: longText, bookTitle: 'Long Book', bookAuthor: 'Author', pageNumber: 99 }],
      400
    );
    assert.equal(slides[0].type, 'intro');
    assert.equal(slides[0].count, 1);
    const quoteParts = slides.slice(1);
    assert.equal(quoteParts.length, parts.length);
    assert.equal(quoteParts[0].partIndex, 0);
    assert.equal(quoteParts[0].totalParts, parts.length);
    assert.equal(quoteParts.map((s) => s.quoteText).join(' '), longText);
  });
});
