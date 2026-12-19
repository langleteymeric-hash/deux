const test = require('node:test');
const assert = require('node:assert/strict');
const {
  nameVariants,
  isPlausibleCharacter,
  categoryFromText,
  realPersonFromText,
  mergeResults,
} = require('../src/search');

test('génère des variantes pour les noms composées', () => {
  const variants = nameVariants('Nefertari Vivi');
  assert.ok(variants.includes('Nefertari Vivi'));
  assert.ok(variants.includes('nefertari vivi'));
  assert.ok(variants.includes('Vivi Nefertari'));
});

test('accepte Elizabeth Olsen comme personne publique', () => {
  assert.equal(isPlausibleCharacter({ name: 'Elizabeth Olsen', bio: 'Actrice américaine.' }), true);
  assert.equal(realPersonFromText('Elizabeth Olsen actrice américaine'), true);
  assert.equal(categoryFromText('Elizabeth Olsen actrice'), 'Actrice');
});

test('accepte Nefertari Vivi comme personnage fictif', () => {
  assert.equal(isPlausibleCharacter({ name: 'Nefertari Vivi', bio: 'Personnage de fiction de One Piece.' }), true);
  assert.equal(realPersonFromText('Nefertari Vivi personnage de fiction'), false);
  assert.equal(categoryFromText('Nefertari Vivi personnage de manga'), 'Manga');
});

test('accepte les acteurs, chanteurs et personnages alternatifs', () => {
  assert.equal(isPlausibleCharacter({ name: 'Wednesday Addams', bio: 'Personnage de fiction de la famille Addams.' }), true);
  assert.equal(isPlausibleCharacter({ name: 'Exemple Acteur', bio: 'Acteur de cinéma.' }), true);
  assert.equal(realPersonFromText('Wednesday Addams personnage de fiction'), false);
});

test('rejette les bateaux, villes et pays', () => {
  assert.equal(isPlausibleCharacter({ name: 'Nefertari Vivi (bateau)', bio: 'Bateau de croisière.' }), false);
  assert.equal(isPlausibleCharacter({ name: 'Vivi', bio: 'Commune française.' }), false);
  assert.equal(isPlausibleCharacter({ name: 'Vivi', bio: 'Pays d’Asie.' }), false);
});

test('ne rejette pas une biographie valide à cause du mot pays', () => {
  assert.equal(isPlausibleCharacter({ name: 'Elizabeth Olsen', bio: 'Actrice américaine dont le cinéma traverse les pays.' }), true);
});

test('fusionne les résultats sans doublons', () => {
  const results = mergeResults([
    { name: 'Elizabeth Olsen', bio: 'Actrice.', source: 'Wikipédia', sourceUrl: 'https://example.test/1' },
    { name: 'elizabeth olsen', bio: '', photoUrl: 'https://example.test/photo.jpg', source: 'Wikidata', sourceUrl: 'https://example.test/2' },
  ]);
  assert.equal(results.length, 1);
  assert.equal(results[0].photoUrl, 'https://example.test/photo.jpg');
  assert.equal(results[0].sources.length, 2);
});
