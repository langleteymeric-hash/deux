const test = require('node:test');
const assert = require('node:assert/strict');
const { generateConversationResponse } = require('../src/ai');

const profile = {
  id: 'prf_test',
  name: 'Aloy',
  bio: 'Héroïne de Horizon.',
  interests: ['Aventure', 'Technologie'],
  personality: 'Curieuse et déterminée.',
  communicationStyle: 'Naturelle et précise.',
  history: 'Chasseresse dans les Terres-interdites.',
};

test('utilise le mode local sans clé API', async () => {
  const result = await generateConversationResponse({
    profile,
    conversation: { messages: [], context: {} },
    userMessage: 'Bonjour',
    targetName: 'Camille',
  });
  assert.equal(result.mode, 'local');
  assert.match(result.body, /Camille/);
  assert.ok(Array.isArray(result.choices));
});

test('bascule vers le mode local si le service distant échoue', async () => {
  const result = await generateConversationResponse({
    profile,
    conversation: { messages: [], context: {} },
    userMessage: 'Bonjour',
    targetName: 'Camille',
    apiKey: 'cle-de-test',
    fetchImpl: async () => { throw new Error('Réseau indisponible'); },
  });
  assert.equal(result.mode, 'local');
  assert.match(result.warning, /mode local/);
});

test('utilise la réponse de l’API configurée', async () => {
  const result = await generateConversationResponse({
    profile,
    conversation: { messages: [], context: {} },
    userMessage: 'Bonjour',
    targetName: 'Camille',
    apiKey: 'cle-de-test',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'Réponse de test IA' } }] }),
    }),
  });
  assert.equal(result.mode, 'ia');
  assert.equal(result.body, 'Réponse de test IA');
});
