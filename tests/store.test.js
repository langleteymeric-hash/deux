const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/store');

test('crée et recharge les données persistantes', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'a-deux-store-'));
  const file = path.join(directory, 'database.json');
  try {
    const store = new Store(file);
    assert.equal(store.data.users[0].username, 'demo');
    assert.ok(store.data.profiles.some((profile) => profile.name === 'Nefertari Vivi'));
    assert.ok(store.data.profiles.some((profile) => profile.name === 'Elizabeth Olsen'));
    assert.ok(Array.isArray(store.data.favorites));
    assert.ok(store.data.profiles.every((profile) => Array.isArray(profile.gallery)));
    store.data.settings.simulation.intervalMinutes = 15;
    await store.save();
    const reloaded = new Store(file);
    assert.equal(reloaded.data.settings.simulation.intervalMinutes, 15);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
