import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getRecapColumns, paginateRecapBooks } from '../src/utils/wrappedRecap.js';

function makeBooks(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `b-${i + 1}`,
    title: `Book ${i + 1}`,
    author: `Author ${i + 1}`,
    status: 'completed',
  }));
}

describe('wrappedRecap layout & pagination', () => {
  it('chooses exact column counts for 1, 2-4, 5-9, 10-20, 21-40 books', () => {
    assert.equal(getRecapColumns(1), 1);
    assert.equal(getRecapColumns(2), 2);
    assert.equal(getRecapColumns(4), 2);
    assert.equal(getRecapColumns(5), 3);
    assert.equal(getRecapColumns(9), 3);
    assert.equal(getRecapColumns(10), 4);
    assert.equal(getRecapColumns(20), 4);
    assert.equal(getRecapColumns(21), 5);
    assert.equal(getRecapColumns(40), 5);
  });

  it('keeps 1..40 books on a single page without dropping any', () => {
    const pages40 = paginateRecapBooks(makeBooks(40));
    assert.equal(pages40.length, 1);
    assert.equal(pages40[0].cols, 5);
    assert.equal(pages40[0].books.length, 40);
  });

  it('paginates >40 books into pages of up to 20 covers each, never dropping a book', () => {
    const pages41 = paginateRecapBooks(makeBooks(41));
    assert.equal(pages41.length, 3);
    assert.deepEqual(pages41.map((p) => p.books.length), [20, 20, 1]);
    assert.deepEqual(pages41.map((p) => p.cols), [4, 4, 1]);
    assert.equal(pages41.reduce((sum, p) => sum + p.books.length, 0), 41);

    const pages60 = paginateRecapBooks(makeBooks(60));
    assert.equal(pages60.length, 3);
    assert.deepEqual(pages60.map((p) => p.books.length), [20, 20, 20]);
    assert.deepEqual(pages60.map((p) => p.cols), [4, 4, 4]);
    assert.equal(pages60.reduce((sum, p) => sum + p.books.length, 0), 60);
  });
});
