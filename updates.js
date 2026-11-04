(function (root) {
  'use strict';
  const KEY = 'releaseCheckV1';
  const API = 'https://api.github.com/repos/Kiro20/dealabs-personal-filters/releases/latest';
  const CACHE_MS = 6 * 60 * 60 * 1000;
  const RETRY_MS = 15 * 60 * 1000;

  function createChecker({ storage, fetchRelease = globalThis.fetch, now = Date.now, timeoutMs = 6000 }) {
    let pending, memoryCache;
    const recent = (timestamp, duration) => Number.isFinite(timestamp)
      && now() >= timestamp && now() - timestamp < duration;
    const timestamp = cache => Math.max(...[cache?.checkedAt, cache?.failedAt]
      .map(value => Number.isFinite(value) && value <= now() ? value : -Infinity));
    async function save(cache) {
      memoryCache = cache;
      try { await storage.set({ [KEY]: cache }); }
      catch { /* Keep the cache in memory if persistent storage is unavailable. */ }
    }
    async function check() {
      let cached;
      try {
        try { cached = (await storage.get(KEY))[KEY]; }
        catch { /* A storage read failure must not prevent a network check. */ }
        if (timestamp(memoryCache) > timestamp(cached)) cached = memoryCache;
        if (recent(cached?.checkedAt, CACHE_MS) || recent(cached?.failedAt, RETRY_MS)) {
          return cached.release || null;
        }
        const controller = new AbortController();
        let timeout;
        try {
          // The deadline covers both the HTTP response and JSON body consumption.
          const data = await Promise.race([
            (async () => {
              const response = await fetchRelease(API, {
                headers: { Accept: 'application/vnd.github+json' },
                credentials: 'omit',
                signal: controller.signal
              });
              if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
              return response.json();
            })(),
            new Promise((resolve, reject) => {
              timeout = setTimeout(() => {
                controller.abort();
                reject(new Error('GitHub update check timed out'));
              }, timeoutMs);
            })
          ]);
          const filters = root.DealabsFilters;
          // Validate the metadata before caching; no release body or remote HTML is stored.
          if (!filters.getUpdateInfo(data, '0.0.0')) throw new Error('Invalid release metadata');
          const release = {
            tag_name: data.tag_name, html_url: data.html_url,
            draft: data.draft, prerelease: data.prerelease
          };
          await save({ checkedAt: now(), release });
          return release;
        } finally {
          clearTimeout(timeout);
        }
      } catch {
        // Keep the last known release and back off even after network/JSON/HTTP errors.
        await save({
          ...(Number.isFinite(cached?.checkedAt) ? { checkedAt: cached.checkedAt } : {}),
          failedAt: now(), release: cached?.release || null
        });
        return cached?.release || null;
      }
    }
    return () => {
      if (!pending) pending = check().finally(() => { pending = null; });
      return pending;
    };
  }
  root.DealabsUpdates = { createChecker };
  if (typeof module !== 'undefined') module.exports = { createChecker };
})(globalThis);
