const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/store');
const { createApp } = require('../src/app');

test('parcourt les fonctionnalités principales de l’API', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'a-deux-api-'));
  const store = new Store(path.join(directory, 'database.json'));
  store.data.settings.simulation.autoPost = false;
  const server = createApp({ store }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';

  t.after(() => {
    server.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  async function request(route, options = {}) {
    const response = await fetch(`${base}${route}`, {
      method: options.method || 'GET',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const data = response.status === 204 ? null : await response.json();
    return { status: response.status, data };
  }

  await t.test('expose une route de santé', async () => {
    const response = await request('/api/health');
    assert.equal(response.status, 200);
    assert.equal(response.data.ok, true);
  });

  await t.test('ouvre la session de démonstration', async () => {
    const response = await request('/api/auth/demo', { method: 'POST' });
    assert.equal(response.status, 200);
    assert.equal(response.data.user.username, 'demo');
    assert.ok(cookie.startsWith('a_deux_session='));
  });

  await t.test('charge le fil et crée une publication', async () => {
    const feed = await request('/api/feed');
    assert.equal(feed.status, 200);
    assert.ok(feed.data.posts.length >= 6);
    const created = await request('/api/posts', { method: 'POST', body: { body: 'Publication de test', imageUrl: '' } });
    assert.equal(created.status, 201);
    assert.equal(created.data.post.body, 'Publication de test');
    const updated = await request(`/api/posts/${created.data.post.id}`, { method: 'PATCH', body: { body: 'Publication modifiée', imageUrl: '' } });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.post.body, 'Publication modifiée');
    const deleted = await request(`/api/posts/${created.data.post.id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 204);
  });

  await t.test('commente et réagit à une publication', async () => {
    const feed = await request('/api/feed');
    const post = feed.data.posts.find((item) => item.id === 'post_aloy');
    const comment = await request(`/api/posts/${post.id}/comments`, { method: 'POST', body: { body: 'Belle perspective !' } });
    assert.equal(comment.status, 201);
    assert.ok(comment.data.post.comments.some((item) => item.body === 'Belle perspective !'));
    const parent = comment.data.post.comments.find((item) => item.body === 'Belle perspective !');
    const reply = await request(`/api/posts/${post.id}/comments`, { method: 'POST', body: { body: 'Réponse imbriquée', parentCommentId: parent.id } });
    assert.equal(reply.status, 201);
    assert.equal(reply.data.post.comments.find((item) => item.body === 'Réponse imbriquée').parentCommentId, parent.id);
    const reaction = await request(`/api/posts/${post.id}/reaction`, { method: 'PUT', body: { type: 'like' } });
    assert.equal(reaction.status, 200);
    assert.equal(reaction.data.post.userReaction, 'like');
  });

  await t.test('gère les abonnements et les profils manuels', async () => {
    const follow = await request('/api/profiles/prf_hermione_granger/follow', { method: 'POST' });
    assert.equal(follow.status, 200);
    assert.equal(follow.data.following, true);
    const created = await request('/api/profiles', {
      method: 'POST',
      body: { name: 'Personnage de test', category: 'Personnage', bio: 'Profil simulé de test.', realPerson: false },
    });
    assert.equal(created.status, 201);
    const duplicate = await request('/api/profiles', {
      method: 'POST',
      body: { name: 'Personnage de test', category: 'Personnage' },
    });
    assert.equal(duplicate.status, 409);
    const imported = await request('/api/profiles/import', {
      method: 'POST',
      body: { name: 'Nefertari Vivi', category: 'Anime', realPerson: false },
    });
    assert.equal(imported.status, 200);
    assert.equal(imported.data.duplicate, true);
  });

  await t.test('gère les favoris, la découverte et les rencontres', async () => {
    const favorite = await request('/api/profiles/prf_hermione_granger/favorite', { method: 'POST' });
    assert.equal(favorite.status, 200);
    assert.equal(favorite.data.favorite, true);
    const favorites = await request('/api/favorites');
    assert.ok(favorites.data.profiles.some((profile) => profile.id === 'prf_hermione_granger'));
    const discover = await request('/api/discover');
    assert.equal(discover.status, 200);
    assert.ok(Array.isArray(discover.data.suggestedProfiles));
    assert.ok(Array.isArray(discover.data.popularPosts));
    assert.ok(Array.isArray(discover.data.trending));
    const activity = await request('/api/me/activity');
    assert.equal(activity.status, 200);
    assert.ok(Array.isArray(activity.data.activities));
    const meeting = await request('/api/profiles/prf_aloy/meet', { method: 'POST' });
    assert.equal(meeting.status, 201);
    assert.ok(meeting.data.conversation.messages.length > 0);
  });

  await t.test('consult et personnalise un profil', async () => {
    const detail = await request('/api/profiles/prf_elizabeth_olsen');
    assert.equal(detail.status, 200);
    assert.equal(detail.data.profile.name, 'Elizabeth Olsen');
    const updated = await request('/api/me/profile', {
      method: 'PATCH',
      body: { name: 'Camille', bio: 'Profil de test', location: 'Lyon', interests: ['Cinéma', 'Musique'] },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.user.profile.location, 'Lyon');
    const relationships = await request('/api/relationships');
    assert.equal(relationships.status, 200);
    assert.ok(Array.isArray(relationships.data.relationships));
  });

  await t.test('conserve les messages et la mémoire du contexte', async () => {
    const before = await request('/api/conversations/conv_demo_elizabeth');
    const sent = await request('/api/conversations/conv_demo_elizabeth/messages', {
      method: 'POST',
      body: { body: 'Parle-moi du cinéma.' },
    });
    assert.equal(sent.status, 201);
    assert.ok(sent.data.conversation.messages.length >= before.data.conversation.messages.length + 2);
    assert.match(sent.data.reply.body, /cinéma|film/i);
    if (sent.data.reply.choices.length) {
      const chosen = await request('/api/conversations/conv_demo_elizabeth/messages', {
        method: 'POST',
        body: { choiceId: sent.data.reply.choices[0].id },
      });
      assert.equal(chosen.status, 201);
    }
    const created = await request('/api/conversations', { method: 'POST', body: { profileId: 'prf_aloy' } });
    assert.equal(created.status, 201);
    const reply = await request(`/api/conversations/${created.data.conversation.id}/messages`, {
      method: 'POST',
      body: { body: 'Bonjour' },
    });
    assert.equal(reply.status, 201);
    assert.match(reply.data.reply.body, /Camille/);
  });

  await t.test('gère les lieux, événements et notifications', async () => {
    const world = await request('/api/world');
    assert.equal(world.status, 200);
    assert.ok(world.data.places.length >= 4);
    const event = await request('/api/events', {
      method: 'POST',
      body: { title: 'Rencontre de test', description: 'Test', placeId: 'lieu_cafe', date: new Date(Date.now() + 86400000).toISOString() },
    });
    assert.equal(event.status, 201);
    const attendance = await request(`/api/events/${event.data.event.id}/toggle-attendance`, { method: 'POST' });
    assert.equal(attendance.status, 200);
    assert.equal(attendance.data.isAttending, false);
    const eventMeeting = await request('/api/events/event_cine/meet', { method: 'POST', body: { profileId: 'prf_nefertari_vivi' } });
    assert.equal(eventMeeting.status, 201);
    const notifications = await request('/api/notifications');
    assert.equal(notifications.status, 200);
    await request('/api/notifications/read-all', { method: 'POST' });
    const after = await request('/api/notifications');
    assert.equal(after.data.unreadCount, 0);
  });

  await t.test('enregistre les clés sans les renvoyer', async () => {
    const current = await request('/api/settings');
    assert.equal(current.status, 200);
    assert.equal(current.data.settings.apiKeys.braveSearchApiKey, false);
    const response = await request('/api/settings', {
      method: 'PATCH',
      body: {
        apiKeys: { braveSearchApiKey: 'cle-de-test', googleSearchApiKey: '', googleSearchCx: '', tmdbApiKey: 'tmdb-de-test', aiApiKey: 'ia-de-test', aiBaseUrl: 'https://api.mistral.ai/v1' },
        simulation: { autoPost: false, intervalMinutes: 30 },
      },
    });
    assert.equal(response.status, 200);
    assert.equal(response.data.settings.apiKeys.braveSearchApiKey, true);
    assert.equal(response.data.settings.apiKeys.tmdbApiKey, true);
    assert.equal(response.data.settings.apiKeys.aiApiKey, true);
    assert.equal(JSON.stringify(response.data).includes('cle-de-test'), false);
    assert.equal(JSON.stringify(response.data).includes('tmdb-de-test'), false);
    assert.equal(JSON.stringify(response.data).includes('ia-de-test'), false);
    assert.equal(store.data.settings.apiKeys.braveSearchApiKey, 'cle-de-test');
    store.data.settings.apiKeys.aiApiKey = '';
    store.data.settings.apiKeys.tmdbApiKey = '';
    assert.equal(store.data.settings.simulation.intervalMinutes, 30);
  });

  await t.test('exécute une interaction simulée', async () => {
    const before = store.data.meta.simulationCount;
    const response = await request('/api/simulation/run', { method: 'POST' });
    assert.equal(response.status, 200);
    assert.ok(response.data.message.length > 0);
    assert.equal(store.data.meta.simulationCount, before + 1);
  });

  await t.test('inscrit un nouvel utilisateur et utilise son nom dans les réponses', async () => {
    const registration = await request('/api/auth/register', {
      method: 'POST',
      body: { username: 'testeur', email: 'testeur@example.test', displayName: 'Alex', password: 'motdepasse123' },
    });
    assert.equal(registration.status, 201);
    const conversation = await request('/api/conversations', { method: 'POST', body: { profileId: 'prf_aloy' } });
    const reply = await request(`/api/conversations/${conversation.data.conversation.id}/messages`, {
      method: 'POST',
      body: { body: 'Bonjour' },
    });
    assert.match(reply.data.reply.body, /Alex/);
    await request('/api/auth/logout', { method: 'POST' });
    const me = await request('/api/auth/me');
    assert.equal(me.status, 401);
    const login = await request('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'demo', password: 'demo1234' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.username, 'demo');
    await request('/api/auth/logout', { method: 'POST' });
  });
});
