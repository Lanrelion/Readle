import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createWrappedCounters } from '../src/utils/wrappedCounters.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe('wrappedCounters (anonymous aggregate counters)', () => {
  it('sends strictly { event, n } with credentials: omit and no Authorization/identifier headers', async () => {
    const requests = [];
    const storage = makeMemoryStorage();
    const counters = createWrappedCounters({
      storage,
      isDoNotTrack: () => false,
      isOnline: () => true,
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'anon-key-value',
      getNow: () => new Date('2026-12-26T10:00:00.000Z'),
      fetchFn: async (url, init) => {
        requests.push({ url, init });
        return { ok: true };
      },
    });

    counters.record('wrapped_opened');
    counters.record('share_recap');
    await counters.flush();

    assert.equal(requests.length, 2);
    for (const req of requests) {
      assert.equal(req.url, 'https://example.supabase.co/rest/v1/rpc/increment_wrapped_counter');
      assert.equal(req.init.method, 'POST');
      assert.equal(req.init.credentials, 'omit');
      assert.deepEqual(Object.keys(req.init.headers).sort(), ['Content-Type', 'apikey']);
      assert.equal('Authorization' in req.init.headers, false);
      assert.equal('Cookie' in req.init.headers, false);

      const body = JSON.parse(req.init.body);
      assert.deepEqual(Object.keys(body).sort(), ['event', 'n']);
      assert.equal(typeof body.event, 'string');
      assert.equal(typeof body.n, 'number');
      assert.equal(body.n >= 1 && body.n <= 20, true);
    }

    assert.deepEqual(
      requests.map((r) => JSON.parse(r.init.body)),
      [
        { event: 'wrapped_opened', n: 1 },
        { event: 'share_recap', n: 1 },
      ]
    );
  });

  it('dedupes wrapped_opened and wrapped_completed once per day, while share events fire per tap', async () => {
    const sent = [];
    const storage = makeMemoryStorage();
    let day = '2026-12-26T10:00:00.000Z';

    const counters = createWrappedCounters({
      storage,
      isDoNotTrack: () => false,
      isOnline: () => true,
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'anon-key-value',
      getNow: () => new Date(day),
      fetchFn: async (_url, init) => {
        sent.push(JSON.parse(init.body));
        return { ok: true };
      },
    });

    assert.equal(counters.record('wrapped_opened'), true);
    assert.equal(counters.record('wrapped_opened'), false);
    assert.equal(counters.record('wrapped_completed'), true);
    assert.equal(counters.record('wrapped_completed'), false);
    assert.equal(counters.record('share_slide'), true);
    assert.equal(counters.record('share_slide'), true);
    await counters.flush();

    // Next day allows opened/completed again
    day = '2026-12-27T10:00:00.000Z';
    assert.equal(counters.record('wrapped_opened'), true);
    await counters.flush();

    const totals = sent.reduce((acc, item) => {
      acc[item.event] = (acc[item.event] || 0) + item.n;
      return acc;
    }, {});

    assert.deepEqual(totals, {
      wrapped_opened: 2,
      wrapped_completed: 1,
      share_slide: 2,
    });
  });

  it('respects Do Not Track by neither queueing nor sending anything', async () => {
    let fetchCount = 0;
    const storage = makeMemoryStorage();
    const counters = createWrappedCounters({
      storage,
      isDoNotTrack: () => true,
      isOnline: () => true,
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'anon-key-value',
      fetchFn: async () => {
        fetchCount += 1;
        return { ok: true };
      },
    });

    assert.equal(counters.record('wrapped_opened'), false);
    assert.equal(counters.record('share_recap'), false);
    await counters.flush();

    assert.equal(fetchCount, 0);
    assert.deepEqual(storage.dump(), {});
  });

  it('queues counts offline, keeps them on failure, and clears after successful flush', async () => {
    let online = false;
    let shouldFail = false;
    const sent = [];
    const storage = makeMemoryStorage();

    const counters = createWrappedCounters({
      storage,
      isDoNotTrack: () => false,
      isOnline: () => online,
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'anon-key-value',
      getNow: () => new Date('2026-12-26T10:00:00.000Z'),
      fetchFn: async (_url, init) => {
        if (shouldFail) throw new Error('network down');
        sent.push(JSON.parse(init.body));
        return { ok: true };
      },
    });

    counters.record('share_recap');
    counters.record('share_recap');
    counters.record('share_slide');
    assert.equal(sent.length, 0);
    assert.ok(storage.getItem('garder-wrapped-counter-queue'));

    // Reconnect but fail -> queue preserved
    online = true;
    shouldFail = true;
    await counters.flush();
    assert.equal(sent.length, 0);
    assert.ok(storage.getItem('garder-wrapped-counter-queue'));

    // Reconnect and succeed -> queue cleared
    shouldFail = false;
    await counters.flush();
    assert.equal(storage.getItem('garder-wrapped-counter-queue'), null);
    assert.deepEqual(sent, [
      { event: 'share_recap', n: 2 },
      { event: 'share_slide', n: 1 },
    ]);
  });
});
