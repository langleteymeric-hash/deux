const test = require('node:test');
const assert = require('node:assert/strict');
const { canRomance, relationshipStatus } = require('../src/social');

const store = {
  data: {
    profiles: [
      { id: 'utilisateur', realPerson: false, adult: true, allowRomance: true },
      { id: 'personne_reelle', realPerson: true, adult: true, allowRomance: false },
      { id: 'adulte_fictif', realPerson: false, adult: true, allowRomance: true },
      { id: 'mineur_ou_inconnu', realPerson: false, adult: false, allowRomance: true },
    ],
  },
};

test('autorise uniquement une romance non explicite entre adultes fictifs consentants', () => {
  assert.equal(canRomance(store, 'utilisateur', 'adulte_fictif'), true);
  assert.equal(canRomance(store, 'utilisateur', 'personne_reelle'), false);
  assert.equal(canRomance(store, 'utilisateur', 'mineur_ou_inconnu'), false);
});

test('calcule les statuts de relation avec confiance et rivalité', () => {
  assert.equal(relationshipStatus(80, 0, 60, true), 'amoureux');
  assert.equal(relationshipStatus(80, 70, 60, true), 'rivalité');
  assert.equal(relationshipStatus(30, 0, 0, false), 'ami');
  assert.equal(relationshipStatus(0, 0, 0, false), 'neutral');
});
