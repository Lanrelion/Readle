import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dateCompletedForStatus } from '../src/utils/bookStatus.js';

describe('dateCompletedForStatus across all status paths', () => {
  const fixedNow = '2026-12-22T10:15:00.000Z';

  it('AddBook: sets dateCompleted when added as completed, null otherwise', () => {
    assert.equal(dateCompletedForStatus('completed', null, fixedNow), fixedNow);
    assert.equal(dateCompletedForStatus('reading', null, fixedNow), null);
    assert.equal(dateCompletedForStatus('wantToRead', null, fixedNow), null);
  });

  it('BookDetail handleMarkCompleted: sets dateCompleted and preserves existing date', () => {
    assert.equal(dateCompletedForStatus('completed', null, fixedNow), fixedNow);
    const earlier = '2026-10-01T08:00:00.000Z';
    assert.equal(dateCompletedForStatus('completed', earlier, fixedNow), earlier);
  });

  it('BookDetail handleUpdateProgress: clears dateCompleted when moving back to reading', () => {
    const previous = '2026-10-01T08:00:00.000Z';
    assert.equal(dateCompletedForStatus('reading', previous, fixedNow), null);
  });

  it('EbookReader PDF progress: sets dateCompleted on final page and clears on earlier page', () => {
    const currentPage = 240;
    const totalPages = 240;
    const onLastPage = currentPage === totalPages ? 'completed' : 'reading';
    const completedDate = dateCompletedForStatus(onLastPage, null, fixedNow);
    assert.equal(completedDate, fixedNow);

    const movedBackStatus = 239 === totalPages ? 'completed' : 'reading';
    assert.equal(dateCompletedForStatus(movedBackStatus, completedDate, fixedNow), null);
  });

  it('EbookReader EPUB progress: clears dateCompleted if status transitions to reading', () => {
    const previous = '2026-10-01T08:00:00.000Z';
    assert.equal(dateCompletedForStatus('reading', previous, fixedNow), null);
  });

  it('Cloud sync / status clearing: clears dateCompleted for wantToRead or reading', () => {
    const previous = '2026-10-01T08:00:00.000Z';
    assert.equal(dateCompletedForStatus('wantToRead', previous, fixedNow), null);
    assert.equal(dateCompletedForStatus('reading', previous, fixedNow), null);
  });
});
