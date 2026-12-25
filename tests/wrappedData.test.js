import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getWrappedData } from '../src/utils/wrappedData.js';

function makeBook(id, dateCompleted, extra = {}) {
  return {
    id,
    title: `Book ${id}`,
    author: `Author ${id}`,
    type: 'ebook',
    status: 'completed',
    dateCompleted,
    ...extra,
  };
}

function sumMonths(datedByMonth) {
  return datedByMonth.reduce((acc, m) => acc + m.books.length, 0);
}

describe('getWrappedData', () => {
  const refNow = new Date(2026, 11, 22, 12, 0, 0);

  it('0 books: returns empty totals, null topMonth/topAuthor/stillReading, zero quotes', () => {
    const res = getWrappedData([], [], 2026, refNow);
    assert.equal(res.year, 2026);
    assert.equal(res.total, 0);
    assert.equal(res.datedByMonth.length, 12);
    assert.equal(sumMonths(res.datedByMonth), 0);
    assert.equal(res.undated.length, 0);
    assert.equal(res.total, sumMonths(res.datedByMonth) + res.undated.length);
    assert.equal(res.topMonth, null);
    assert.equal(res.topAuthor, null);
    assert.equal(res.stillReading, null);
    assert.deepEqual(res.formatSplit, { physical: 0, ebook: 0 });
    assert.deepEqual(res.quotes, []);
    assert.deepEqual(res.recapBooks, []);
  });

  it('1 book: returns total 1, topMonth set, topAuthor null, stillReading picks most recent reading book', () => {
    const books = [
      makeBook('b1', '2026-04-10T10:00:00.000Z', { type: 'physical' }),
      { id: 'r1', title: 'Old Read', status: 'reading', updatedAt: '2026-11-01T10:00:00Z' },
      { id: 'r2', title: 'Latest Read', status: 'reading', updatedAt: '2026-12-20T10:00:00Z' },
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.total, 1);
    assert.equal(res.total, sumMonths(res.datedByMonth) + res.undated.length);
    assert.equal(res.topMonth?.month, 3);
    assert.equal(res.topMonth?.count, 1);
    assert.equal(res.topAuthor, null);
    assert.equal(res.stillReading?.id, 'r2');
    assert.deepEqual(res.formatSplit, { physical: 1, ebook: 0 });
    assert.equal(res.recapBooks.length, 1);
  });

  it('4 books: undated only -> topMonth is null and invariant holds', () => {
    const books = [
      makeBook('u1', null, { type: 'physical' }),
      makeBook('u2', null, { type: 'ebook' }),
      makeBook('u3', null, { type: 'physical' }),
      makeBook('u4', null, { type: 'ebook' }),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.total, 4);
    assert.equal(sumMonths(res.datedByMonth), 0);
    assert.equal(res.undated.length, 4);
    assert.equal(res.total, sumMonths(res.datedByMonth) + res.undated.length);
    assert.equal(res.topMonth, null);
    assert.deepEqual(res.formatSplit, { physical: 2, ebook: 2 });
    assert.equal(res.recapBooks.length, 4);
  });

  it('12 books: all dated across 12 months -> month tie returns topMonth null', () => {
    const books = Array.from({ length: 12 }, (_, i) => {
      const mm = String(i + 1).padStart(2, '0');
      return makeBook(`m${i + 1}`, `2026-${mm}-15T12:00:00.000Z`, {
        type: i % 2 === 0 ? 'physical' : 'ebook',
      });
    });
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.total, 12);
    assert.equal(res.undated.length, 0);
    assert.equal(res.total, sumMonths(res.datedByMonth) + res.undated.length);
    assert.equal(res.topMonth, null);
    assert.deepEqual(res.formatSplit, { physical: 6, ebook: 6 });
  });

  it('month tie with mixed counts (e.g. Jan=3, Feb=3, Mar=1) -> topMonth is null', () => {
    const books = [
      makeBook('j1', '2026-01-02T10:00:00.000Z'),
      makeBook('j2', '2026-01-05T10:00:00.000Z'),
      makeBook('j3', '2026-01-09T10:00:00.000Z'),
      makeBook('f1', '2026-02-02T10:00:00.000Z'),
      makeBook('f2', '2026-02-05T10:00:00.000Z'),
      makeBook('f3', '2026-02-09T10:00:00.000Z'),
      makeBook('m1', '2026-03-01T10:00:00.000Z'),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.topMonth, null);
  });

  it('repeated author: normalizes case/whitespace and breaks ties by earliest completed book', () => {
    const books = [
      makeBook('a1', '2026-06-01T10:00:00.000Z', { author: 'Ursula K. Le Guin' }),
      makeBook('a2', '2026-08-01T10:00:00.000Z', { author: '  ursula   k. le guin ' }),
      makeBook('b1', '2026-02-01T10:00:00.000Z', { author: 'Octavia Butler' }),
      makeBook('b2', '2026-09-01T10:00:00.000Z', { author: 'octavia butler' }),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.deepEqual(res.topAuthor, { author: 'Octavia Butler', count: 2 });
  });

  it('40 books: mixed dated and undated, clear topMonth, invariant holds', () => {
    const books = [
      ...Array.from({ length: 6 }, (_, i) =>
        makeBook(`may-${i}`, `2026-05-${String(2 + i * 3).padStart(2, '0')}T12:00:00.000Z`)
      ),
      ...Array.from({ length: 30 }, (_, i) => {
        const m = (i % 10) + 1;
        const mm = String(m === 5 ? 11 : m).padStart(2, '0');
        return makeBook(`d-${i}`, `2026-${mm}-10T12:00:00.000Z`);
      }),
      ...Array.from({ length: 4 }, (_, i) => makeBook(`u-${i}`, null)),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.total, 40);
    assert.equal(sumMonths(res.datedByMonth), 36);
    assert.equal(res.undated.length, 4);
    assert.equal(res.total, sumMonths(res.datedByMonth) + res.undated.length);
    assert.equal(res.topMonth?.month, 4); // May
    assert.equal(res.topMonth?.count, 6);
  });

  it('60 books: respects year parameter and maintains total invariant', () => {
    const books = [
      ...Array.from({ length: 50 }, (_, i) => {
        const mm = String((i % 12) + 1).padStart(2, '0');
        const dd = String(1 + Math.floor(i / 12) * 5).padStart(2, '0');
        return makeBook(`d-${i}`, `2026-${mm}-${dd}T12:00:00.000Z`, {
          type: i % 3 === 0 ? 'physical' : 'ebook',
        });
      }),
      ...Array.from({ length: 10 }, (_, i) => makeBook(`u-${i}`, null, { type: 'physical' })),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.total, 60);
    assert.equal(sumMonths(res.datedByMonth), 50);
    assert.equal(res.undated.length, 10);
    assert.equal(res.total, sumMonths(res.datedByMonth) + res.undated.length);
    assert.equal(res.recapBooks.length, 60);
    assert.equal(res.formatSplit.physical + res.formatSplit.ebook, 60);
  });

  it('30 quotes: returns all quotes ordered by book completion (dated -> undated -> reading) then pageNumber asc (nulls last) then dateSaved, without personalNote', () => {
    const books = [
      makeBook('completed-late', '2026-07-01T10:00:00.000Z', { title: 'Late', author: 'Auth B' }),
      makeBook('completed-early', '2026-02-01T10:00:00.000Z', { title: 'Early', author: 'Auth A' }),
      makeBook('completed-undated', null, { title: 'Undated', author: 'Auth C' }),
      { id: 'still-reading', title: 'Reading', author: 'Auth D', status: 'reading', updatedAt: '2026-12-01T10:00:00Z' },
    ];

    const quotes = [];
    // 10 quotes on completed-late (pages descending to test sort, plus nulls)
    for (let i = 0; i < 10; i++) {
      quotes.push({
        id: `q-late-${i}`,
        bookId: 'completed-late',
        quoteText: `Late quote ${i}`,
        pageNumber: i < 2 ? null : 100 - i * 5,
        personalNote: 'secret note',
        dateSaved: `2026-07-0${(i % 9) + 1}T10:00:00Z`,
      });
    }
    // 10 quotes on completed-early
    for (let i = 0; i < 10; i++) {
      quotes.push({
        id: `q-early-${i}`,
        bookId: 'completed-early',
        quoteText: `Early quote ${i}`,
        pageNumber: 50 - i * 3,
        personalNote: 'private thought',
        dateSaved: '2026-02-02T10:00:00Z',
      });
    }
    // 5 quotes on completed-undated
    for (let i = 0; i < 5; i++) {
      quotes.push({
        id: `q-undated-${i}`,
        bookId: 'completed-undated',
        quoteText: `Undated quote ${i}`,
        pageNumber: 20 - i,
        personalNote: 'note',
        dateSaved: '2026-03-01T10:00:00Z',
      });
    }
    // 5 quotes on still-reading
    for (let i = 0; i < 5; i++) {
      quotes.push({
        id: `q-reading-${i}`,
        bookId: 'still-reading',
        quoteText: `Reading quote ${i}`,
        pageNumber: null,
        personalNote: 'note',
        dateSaved: `2026-12-0${5 - i}T10:00:00Z`,
      });
    }

    const res = getWrappedData(books, quotes, 2026, refNow);
    assert.equal(res.quotes.length, 30);

    // Book group order: Early (0..9) -> Late (10..19) -> Undated (20..24) -> Reading (25..29)
    assert.equal(res.quotes[0].bookTitle, 'Early');
    assert.equal(res.quotes[9].bookTitle, 'Early');
    assert.equal(res.quotes[10].bookTitle, 'Late');
    assert.equal(res.quotes[19].bookTitle, 'Late');
    assert.equal(res.quotes[20].bookTitle, 'Undated');
    assert.equal(res.quotes[25].bookTitle, 'Reading');

    // Within Early: pageNumber ascending
    assert.ok(res.quotes[0].pageNumber < res.quotes[1].pageNumber);

    // Within Late: numbered pages ascending, nulls last
    assert.equal(res.quotes[18].pageNumber, null);
    assert.equal(res.quotes[19].pageNumber, null);

    // Within Reading (all null pageNumbers): ordered by dateSaved ascending
    assert.equal(res.quotes[25].quoteText, 'Reading quote 4');

    // Strictly no personalNote on any item, only exact 4 keys
    for (const item of res.quotes) {
      assert.equal('personalNote' in item, false);
      assert.deepEqual(Object.keys(item).sort(), ['bookAuthor', 'bookTitle', 'pageNumber', 'quoteText']);
    }
  });

  it('deduplicates completed books with matching normalised ISBN (keeps earliest dateCompleted, merges quotes)', () => {
    const books = [
      makeBook('dup-isbn-1', '2026-08-10T10:00:00.000Z', {
        title: 'Co-wives, Co-widows',
        author: 'Adrienne Yabouza',
        isbn: '978-1-911284-80-2',
        type: 'physical',
        cover: null,
      }),
      makeBook('dup-isbn-2', '2026-04-05T10:00:00.000Z', {
        title: 'Co-wives, Co-widows',
        author: 'Adrienne Yabouza',
        isbn: '9781911284802',
        type: 'ebook',
        cover: 'data:image/png;base64,abc',
      }),
    ];
    const quotes = [
      { id: 'q1', bookId: 'dup-isbn-1', quoteText: 'Quote from record 1', pageNumber: 40, dateSaved: '2026-08-10T10:00:00Z' },
      { id: 'q2', bookId: 'dup-isbn-2', quoteText: 'Quote from record 2', pageNumber: 12, dateSaved: '2026-04-05T10:00:00Z' },
    ];

    const res = getWrappedData(books, quotes, 2026, refNow);
    assert.equal(res.total, 1);
    assert.equal(res.recapBooks.length, 1);
    assert.equal(res.recapBooks[0].dateCompleted, '2026-04-05T10:00:00.000Z');
    assert.equal(res.recapBooks[0].cover, 'data:image/png;base64,abc');
    assert.equal(res.formatSplit.physical + res.formatSplit.ebook, 1);
    assert.equal(res.topAuthor, null); // only 1 unique book, not 2
    assert.equal(res.topMonth?.month, 3); // April (earliest dateCompleted)
    assert.equal(res.quotes.length, 2);
    assert.deepEqual(res.quotes.map((q) => q.quoteText), ['Quote from record 2', 'Quote from record 1']);
  });

  it('deduplicates completed books without ISBN by normalised title + author (punctuation/case/whitespace) and keeps all quotes', () => {
    const books = [
      makeBook('cw-1', '2026-09-01T10:00:00.000Z', {
        title: 'Co-wives, Co-widows',
        author: 'Adrienne Yabouza',
        isbn: null,
        type: 'ebook',
      }),
      makeBook('cw-2', '2026-03-14T10:00:00.000Z', {
        title: '  co wives   co widows! ',
        author: 'adrienne   yabouza.',
        isbn: '',
        type: 'physical',
      }),
      makeBook('other', '2026-06-01T10:00:00.000Z', {
        title: 'Another Book',
        author: 'Someone Else',
        isbn: null,
        type: 'physical',
      }),
    ];
    const quotes = [
      { id: 'q-a', bookId: 'cw-1', quoteText: 'First duplicate quote', pageNumber: 88, dateSaved: '2026-09-02T10:00:00Z' },
      { id: 'q-b', bookId: 'cw-2', quoteText: 'Second duplicate quote', pageNumber: 15, dateSaved: '2026-03-15T10:00:00Z' },
      { id: 'q-c', bookId: 'other', quoteText: 'Other book quote', pageNumber: 10, dateSaved: '2026-06-02T10:00:00Z' },
    ];

    const res = getWrappedData(books, quotes, 2026, refNow);
    assert.equal(res.total, 2);
    assert.equal(res.recapBooks.length, res.total);
    assert.equal(res.datedByMonth.reduce((s, m) => s + m.books.length, 0) + res.undated.length, res.total);
    assert.equal(res.recapBooks[0].dateCompleted, '2026-03-14T10:00:00.000Z');
    assert.equal(res.topAuthor, null); // Adrienne Yabouza only counted once
    assert.equal(res.formatSplit.physical + res.formatSplit.ebook, 2);

    // All 3 quotes preserved; both Co-wives quotes grouped under the single canonical book (March, before June)
    assert.equal(res.quotes.length, 3);
    assert.deepEqual(
      res.quotes.map((q) => q.quoteText),
      ['Second duplicate quote', 'First duplicate quote', 'Other book quote']
    );
  });

  it('single completed book record appears exactly once on recap and total equals recapBooks.length', () => {
    const books = [
      makeBook('single-cw', '2026-05-01T10:00:00.000Z', {
        title: 'Co-wives, Co-widows',
        author: 'Adrienne Yabouza',
      }),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.total, 1);
    assert.equal(res.recapBooks.length, 1);
    assert.equal(res.recapBooks[0].id, 'single-cw');
  });

  it('genres: 0 genres returns empty array and counts all completed books as untagged', () => {
    const books = [
      makeBook('g0-1', '2026-02-01T10:00:00.000Z', { tags: [] }),
      makeBook('g0-2', '2026-03-01T10:00:00.000Z'),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.deepEqual(res.genres, []);
    assert.equal(res.taggedBooksCount, 0);
    assert.equal(res.untaggedBooksCount, 2);
  });

  it('genres: 1 genre across books yields single distinct genre', () => {
    const books = [
      makeBook('g1-1', '2026-02-01T10:00:00.000Z', { tags: ['Fiction'] }),
      makeBook('g1-2', '2026-03-01T10:00:00.000Z', { tags: ['  fiction '] }),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.deepEqual(res.genres, ['fiction']);
    assert.equal(res.taggedBooksCount, 2);
    assert.equal(res.untaggedBooksCount, 0);
  });

  it('genres: 5 genres with mixed tagged/untagged books and case-variant duplicates', () => {
    const books = [
      makeBook('g5-1', '2026-01-05T10:00:00.000Z', { tags: ['Fiction', '  History '] }),
      makeBook('g5-2', '2026-02-05T10:00:00.000Z', { tags: ['fiction', 'SCI-FI', 'poetry'] }),
      makeBook('g5-3', '2026-03-05T10:00:00.000Z', { tags: ['Self-Help', '  sci-fi  '] }),
      makeBook('g5-4', '2026-04-05T10:00:00.000Z', { tags: [] }),
      makeBook('g5-5', '2026-05-05T10:00:00.000Z'),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.deepEqual(res.genres, ['fiction', 'history', 'poetry', 'sci-fi', 'self-help']);
    assert.equal(res.taggedBooksCount, 3);
    assert.equal(res.untaggedBooksCount, 2);
    assert.equal(res.taggedBooksCount + res.untaggedBooksCount, res.total);
  });

  it('genres: 30 distinct genres preserved without dropping any', () => {
    const thirtyTags = Array.from({ length: 30 }, (_, i) => `Genre ${String(i + 1).padStart(2, '0')}`);
    const books = [
      makeBook('g30-1', '2026-01-05T10:00:00.000Z', { tags: thirtyTags.slice(0, 15) }),
      makeBook('g30-2', '2026-02-05T10:00:00.000Z', { tags: thirtyTags.slice(15) }),
    ];
    const res = getWrappedData(books, [], 2026, refNow);
    assert.equal(res.genres.length, 30);
    assert.equal(res.taggedBooksCount, 2);
    assert.equal(res.untaggedBooksCount, 0);
  });
});
