export const ALLOWED_WRAPPED_EVENTS = Object.freeze([
  'wrapped_opened',
  'wrapped_completed',
  'share_recap',
  'share_slide',
]);

const ONCE_PER_DAY_EVENTS = new Set(['wrapped_opened', 'wrapped_completed']);
export const MAX_COUNT_PER_CALL = 20;

const QUEUE_KEY = 'garder-wrapped-counter-queue';
const DAILY_FLAGS_KEY = 'garder-wrapped-counter-daily';

function getDayKey(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function defaultDoNotTrack() {
  if (typeof navigator === 'undefined') return false;
  const dnt =
    navigator.doNotTrack ??
    (typeof window !== 'undefined' ? window.doNotTrack : undefined) ??
    navigator.msDoNotTrack;
  return dnt === '1' || dnt === 'yes';
}

function getDefaultStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson(storage, key, fallback) {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota/privacy failures
  }
}

function getEnv(name) {
  try {
    return typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env[name] : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Anonymous aggregate counter client for Wrapped.
 * - Counts events only (never users, devices, books, quotes, tags, IPs, or timing).
 * - Sends NO cookies and NO Authorization header.
 * - Respects Do Not Track by neither queueing nor sending anything.
 * - Offline-first: queues plain integer counts per event per day, flushes when online.
 */
export function createWrappedCounters({
  fetchFn = typeof fetch === 'function' ? fetch : null,
  storage = getDefaultStorage(),
  isDoNotTrack = defaultDoNotTrack,
  isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false),
  supabaseUrl = getEnv('VITE_SUPABASE_URL'),
  supabaseAnonKey = getEnv('VITE_SUPABASE_ANON_KEY'),
  getNow = () => new Date(),
} = {}) {
  let flushing = false;
  let flushAgain = false;
  let inFlightPromise = null;

  function canSend() {
    if (isDoNotTrack()) return false;
    if (!fetchFn || !supabaseUrl || !supabaseAnonKey) return false;
    if (String(supabaseUrl).includes('placeholder-project.supabase.co')) return false;
    return true;
  }

  function decrementStoredCount(day, event, amount) {
    const liveQueue = readJson(storage, QUEUE_KEY, {});
    const liveBucket = liveQueue[day];
    if (!liveBucket || typeof liveBucket !== 'object') return;
    const next = Math.floor(Number(liveBucket[event]) || 0) - amount;
    if (next <= 0) {
      delete liveBucket[event];
    } else {
      liveBucket[event] = next;
    }
    if (Object.keys(liveBucket).length === 0) {
      delete liveQueue[day];
    }
    if (Object.keys(liveQueue).length === 0) {
      try {
        storage?.removeItem(QUEUE_KEY);
      } catch {
        writeJson(storage, QUEUE_KEY, {});
      }
    } else {
      writeJson(storage, QUEUE_KEY, liveQueue);
    }
  }

  function record(event) {
    try {
      if (isDoNotTrack()) return false;
      if (!ALLOWED_WRAPPED_EVENTS.includes(event)) return false;

      const day = getDayKey(getNow());

      // Local-only daily flag for opened & completed (never transmitted)
      if (ONCE_PER_DAY_EVENTS.has(event)) {
        const flags = readJson(storage, DAILY_FLAGS_KEY, {});
        if (flags[event] === day) {
          return false;
        }
        flags[event] = day;
        writeJson(storage, DAILY_FLAGS_KEY, flags);
      }

      // Queue plain integer count per event per day
      const queue = readJson(storage, QUEUE_KEY, {});
      const dayBucket = queue[day] && typeof queue[day] === 'object' ? queue[day] : {};
      dayBucket[event] = (Number(dayBucket[event]) || 0) + 1;
      queue[day] = dayBucket;
      writeJson(storage, QUEUE_KEY, queue);

      if (isOnline()) {
        void flush();
      }
      return true;
    } catch {
      return false;
    }
  }

  async function flush() {
    if (flushing) {
      flushAgain = true;
      return inFlightPromise;
    }
    if (!canSend() || !isOnline()) return undefined;

    flushing = true;
    inFlightPromise = (async () => {
      try {
        do {
          flushAgain = false;
          const snapshot = readJson(storage, QUEUE_KEY, {});
          const days = Object.keys(snapshot).sort();
          const endpoint = `${String(supabaseUrl).replace(/\/+$/, '')}/rest/v1/rpc/increment_wrapped_counter`;

          for (const day of days) {
            const bucket = snapshot[day];
            if (!bucket || typeof bucket !== 'object') {
              continue;
            }

            for (const event of Object.keys(bucket)) {
              if (!ALLOWED_WRAPPED_EVENTS.includes(event)) continue;

              let remaining = Math.floor(Number(bucket[event]) || 0);
              while (remaining > 0) {
                const batch = Math.min(remaining, MAX_COUNT_PER_CALL);
                try {
                  const res = await fetchFn(endpoint, {
                    method: 'POST',
                    credentials: 'omit',
                    headers: {
                      'Content-Type': 'application/json',
                      apikey: supabaseAnonKey,
                    },
                    body: JSON.stringify({ event, n: batch }),
                  });

                  if (!res || !res.ok) {
                    return;
                  }
                  decrementStoredCount(day, event, batch);
                  remaining -= batch;
                } catch {
                  return;
                }
              }
            }
          }
        } while (flushAgain && isOnline());
      } catch {
        // Never block or break UI
      } finally {
        flushing = false;
        inFlightPromise = null;
      }
    })();

    return inFlightPromise;
  }

  return {
    record,
    flush,
  };
}

export const wrappedCounters = createWrappedCounters();
