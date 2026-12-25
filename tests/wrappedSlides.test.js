import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getWrappedData } from '../src/utils/wrappedData.js';
import { getVisibleWrappedSlides } from '../src/utils/wrappedSlides.js';

describe('WRAPPED_SLIDE_REGISTRY visibility rules', () => {
  const refNow = new Date(2026, 11, 22, 12, 0, 0);

  it('shows only the single empty slide when total completed books is 0', () => {
    const data = getWrappedData(
      [{ id: 'r1', title: 'Reading Now', status: 'reading' }],
      [{ id: 'q1', bookId: 'r1', quoteText: 'A quote' }],
      2026,
      refNow
    );
    const slides = getVisibleWrappedSlides(data);
    assert.deepEqual(
      slides.map((s) => s.id),
      ['empty']
    );
  });

  it('skips slides whose rules are false and counts quotes as ONE progress segment', () => {
    const data = getWrappedData(
      [
        {
          id: 'b1',
          title: 'Dune',
          author: 'Frank Herbert',
          type: 'physical',
          status: 'completed',
          dateCompleted: '2026-05-01T10:00:00.000Z',
        },
      ],
      [
        { id: 'q1', bookId: 'b1', quoteText: 'Quote 1', dateSaved: '2026-05-01T10:00:00.000Z' },
        { id: 'q2', bookId: 'b1', quoteText: 'Quote 2', dateSaved: '2026-05-01T10:05:00.000Z' },
        { id: 'q3', bookId: 'b1', quoteText: 'Quote 3', dateSaved: '2026-05-01T10:10:00.000Z' },
      ],
      2026,
      refNow
    );

    const slides = getVisibleWrappedSlides(data);
    const ids = slides.map((s) => s.id);
    assert.equal(ids.includes('empty'), false);
    assert.equal(ids.includes('undated'), false);
    assert.equal(ids.includes('topAuthor'), false);
    assert.equal(ids.includes('stillReading'), false);
    assert.equal(ids.filter((id) => id === 'quotes').length, 1);
    assert.deepEqual(ids, ['open', 'number', 'topMonth', 'quotes', 'formatSplit', 'recap']);
  });

  it('keeps the single quotes segment when total > 0 and quotes is empty', () => {
    const data = getWrappedData(
      [
        {
          id: 'b1',
          title: 'Dune',
          author: 'Frank Herbert',
          type: 'physical',
          status: 'completed',
          dateCompleted: '2026-05-01T10:00:00.000Z',
        },
      ],
      [],
      2026,
      refNow
    );
    const slides = getVisibleWrappedSlides(data);
    assert.equal(slides.filter((s) => s.id === 'quotes').length, 1);
  });

  it('skips genres slide when 0 or 1 distinct genre exists', () => {
    const dataZero = getWrappedData(
      [{ id: 'b1', title: 'Book', author: 'A', type: 'physical', status: 'completed', dateCompleted: '2026-05-01T10:00:00.000Z', tags: [] }],
      [],
      2026,
      refNow
    );
    assert.equal(getVisibleWrappedSlides(dataZero).some((s) => s.id === 'genres'), false);

    const dataOne = getWrappedData(
      [
        { id: 'b1', title: 'Book 1', author: 'A', type: 'physical', status: 'completed', dateCompleted: '2026-05-01T10:00:00.000Z', tags: ['Fiction'] },
        { id: 'b2', title: 'Book 2', author: 'B', type: 'ebook', status: 'completed', dateCompleted: '2026-06-01T10:00:00.000Z', tags: ['  fiction '] },
      ],
      [],
      2026,
      refNow
    );
    assert.equal(getVisibleWrappedSlides(dataOne).some((s) => s.id === 'genres'), false);
  });

  it('places genres slide after topAuthor and before formatSplit when 2+ distinct genres exist', () => {
    const data = getWrappedData(
      [
        { id: 'b1', title: 'Book 1', author: 'Same Author', type: 'physical', status: 'completed', dateCompleted: '2026-05-01T10:00:00.000Z', tags: ['Fiction', 'History'] },
        { id: 'b2', title: 'Book 2', author: 'Same Author', type: 'ebook', status: 'completed', dateCompleted: '2026-06-01T10:00:00.000Z', tags: ['Sci-Fi'] },
      ],
      [],
      2026,
      refNow
    );
    const ids = getVisibleWrappedSlides(data).map((s) => s.id);
    const topAuthorIdx = ids.indexOf('topAuthor');
    const genresIdx = ids.indexOf('genres');
    const formatIdx = ids.indexOf('formatSplit');
    assert.ok(topAuthorIdx !== -1 && genresIdx !== -1 && formatIdx !== -1);
    assert.equal(genresIdx, topAuthorIdx + 1);
    assert.equal(formatIdx, genresIdx + 1);
  });
});
