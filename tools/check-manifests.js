const assert = require('node:assert/strict');
const chromium = require('../manifest.json');
const firefox = require('../manifest.firefox.json');
const safari = require('../manifest.safari.json');

for (const manifest of [chromium, firefox, safari]) {
  assert.equal(manifest.manifest_version, 3);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.deepEqual(manifest.host_permissions, ['https://api.github.com/*']);
  assert.deepEqual(manifest.content_scripts[0].matches, ['https://www.dealabs.com/tous']);
  assert.deepEqual(manifest.content_scripts[0].js, ['filters.js', 'updates.js', 'panel.js', 'content.js']);
}

assert.equal(chromium.version, firefox.version);
assert.equal(chromium.version, safari.version);
assert.equal(chromium.version, require('../package.json').version);
assert.equal(firefox.browser_specific_settings.gecko.data_collection_permissions.required[0], 'none');
assert.match(safari.browser_specific_settings.safari.strict_min_version, /^\d+\.\d+$/);
assert.equal(safari.browser_specific_settings.gecko, undefined);
assert.equal(safari.minimum_chrome_version, undefined);
console.log('Manifestes Chromium, Firefox et Safari cohérents');
