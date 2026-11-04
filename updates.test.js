const { test } = require('node:test');
const assert = require('node:assert/strict');
require('./filters');
const { createChecker } = require('./updates');
const KEY = 'releaseCheckV1';
const release = {
  tag_name: 'v1.6.0', html_url: 'https://github.com/Kiro20/dealabs-personal-filters/releases/tag/v1.6.0',
  draft: false, prerelease: false
};
function fixture(cache, fetchRelease, timeoutMs = 1000) {
  let time = 100_000_000;
  let requests = 0;
  const data = { [KEY]: cache };
  const check = createChecker({
    storage: { get: async () => data, set: async value => Object.assign(data, value) },
    fetchRelease: async (...args) => { requests++; return fetchRelease(...args); },
    now: () => time, timeoutMs
  });
  return { check, data, requests: () => requests, advance: ms => { time += ms; }, now: () => time };
}
test('réutilise le cache récent sans requête', async () => {
  const f = fixture({ checkedAt: 100_000_000, release }, () => { throw Error('unexpected request'); });
  assert.deepEqual(await f.check(), release);
  assert.equal(f.requests(), 0);
});
test('partage une vérification simultanée et enregistre seulement les métadonnées', async () => {
  const f = fixture(null, async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/Kiro20/dealabs-personal-filters/releases/latest');
    assert.equal(options.credentials, 'omit');
    return { ok: true, json: async () => ({ ...release, body: '<script>remote</script>' }) };
  });
  const [a, b] = await Promise.all([f.check(), f.check()]);
  assert.deepEqual(a, release);
  assert.deepEqual(b, release);
  assert.equal(f.requests(), 1);
  assert.deepEqual(f.data[KEY], { checkedAt: f.now(), release });
});
test('attend quinze minutes après une erreur HTTP et conserve la dernière release', async () => {
  const f = fixture({ checkedAt: 1, release }, async () => ({ ok: false, status: 429 }));
  assert.deepEqual(await f.check(), release);
  await f.check();
  assert.equal(f.requests(), 1);
  f.advance(15 * 60 * 1000);
  await f.check();
  assert.equal(f.requests(), 2);
});
test('réessaie après six heures et ignore une date située dans le futur', async () => {
  const f = fixture({ checkedAt: 100_000_000, release }, async () => ({ ok: true, json: async () => release }));
  f.advance(6 * 60 * 60 * 1000);
  await f.check();
  assert.equal(f.requests(), 1);
  f.data[KEY].checkedAt = f.now() + 1000;
  await f.check();
  assert.equal(f.requests(), 2);
});
test('une réponse JSON invalide ne détruit pas la release précédente', async () => {
  const f = fixture({ checkedAt: 1, release }, async () => ({ ok: true, json: async () => { throw Error('bad JSON'); } }));
  assert.deepEqual(await f.check(), release);
  assert.equal(f.data[KEY].failedAt, f.now());
});
test('rejette les métadonnées pointant vers un site tiers', async () => {
  const f = fixture(null, async () => ({ ok: true, json: async () => ({ ...release, html_url: 'https://example.com' }) }));
  assert.equal(await f.check(), null);
  assert.equal(f.data[KEY].release, null);
});
test('le délai maximum couvre un corps JSON qui ne termine jamais', async () => {
  let signal;
  const f = fixture(null, async (url, options) => {
    signal = options.signal;
    return { ok: true, json: () => new Promise(() => {}) };
  }, 20);
  assert.equal(await f.check(), null);
  assert.equal(signal.aborted, true);
  assert.equal(f.data[KEY].failedAt, f.now());
});
test('une erreur réseau ou de stockage ne bloque pas le filtrage', async () => {
  const f = fixture(null, async () => { throw Error('offline'); });
  assert.equal(await f.check(), null);
  await f.check();
  assert.equal(f.requests(), 1);
  const check = createChecker({
    storage: { get: async () => { throw Error('storage'); }, set: async () => { throw Error('storage'); } },
    fetchRelease: async () => { throw Error('offline'); }
  });
  assert.equal(await check(), null);
});
test('une erreur de sauvegarde conserve la nouvelle release et le cache en mémoire', async () => {
  let requests = 0;
  const check = createChecker({
    storage: { get: async () => ({}), set: async () => { throw Error('quota'); } },
    fetchRelease: async () => { requests++; return { ok: true, json: async () => release }; }
  });
  assert.deepEqual(await check(), release);
  assert.deepEqual(await check(), release);
  assert.equal(requests, 1);
});
test('le délai après échec fonctionne même quand le stockage est indisponible', async () => {
  let requests = 0;
  const check = createChecker({
    storage: { get: async () => { throw Error('unavailable'); }, set: async () => { throw Error('unavailable'); } },
    fetchRelease: async () => { requests++; throw Error('offline'); }
  });
  assert.equal(await check(), null);
  assert.equal(await check(), null);
  assert.equal(requests, 1);
});
