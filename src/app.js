const express = require('express');
const path = require('path');
const {
  id,
  now,
  cleanText,
  normalizeText,
  safeImageUrl,
  safeHttpUrl,
  asyncHandler,
  httpError,
  clamp,
} = require('./utils');
const auth = require('./auth');
const social = require('./social');
const { addNotification, updateRelationship } = social;
const { searchCharacters } = require('./search');
const { runSimulation, generateReply, extractTopic } = require('./simulation');

function createApp({ store }) {
  const app = express();
  const ah = asyncHandler;
  app.locals.store = store;
  app.use(express.json({ limit: '15mb' }));
  app.use(auth.attachUser);

  function userPayload(user) {
    const profile = store.data.profiles.find((item) => item.id === user.profileId);
    return auth.userDTO(user, social.publicProfile(store, profile));
  }

  function findPost(postId) {
    const post = store.data.posts.find((item) => item.id === postId);
    if (!post) throw httpError(404, 'Publication introuvable.');
    return post;
  }

  function findConversation(conversationId, profileId) {
    const conversation = store.data.conversations.find((item) => item.id === conversationId);
    if (!conversation || !conversation.participantProfileIds.includes(profileId)) {
      throw httpError(404, 'Conversation introuvable.');
    }
    return conversation;
  }

  function postDTO(post, currentProfileId) {
    const reactionCounts = { like: 0, love: 0, wow: 0, sad: 0, angry: 0 };
    post.reactions.forEach((reaction) => {
      if (reactionCounts[reaction.type] !== undefined) reactionCounts[reaction.type] += 1;
    });
    const userReaction = post.reactions.find((reaction) => reaction.profileId === currentProfileId);
    return {
      id: post.id,
      author: social.publicProfile(store, social.getProfile(store, post.authorProfileId)),
      body: post.body,
      imageUrl: post.imageUrl || '',
      createdAt: post.createdAt,
      comments: post.comments.map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt,
        author: social.publicProfile(store, social.getProfile(store, comment.authorProfileId)),
      })),
      reactionCounts,
      userReaction: userReaction ? userReaction.type : null,
      canDelete: post.authorProfileId === currentProfileId,
    };
  }

  function settingsDTO() {
    return {
      apiKeys: {
        braveSearchApiKey: Boolean(store.data.settings.apiKeys.braveSearchApiKey || process.env.BRAVE_SEARCH_API_KEY),
        googleSearchApiKey: Boolean(store.data.settings.apiKeys.googleSearchApiKey || process.env.GOOGLE_SEARCH_API_KEY),
        googleSearchCx: Boolean(store.data.settings.apiKeys.googleSearchCx || process.env.GOOGLE_SEARCH_CX),
      },
      simulation: { ...store.data.settings.simulation },
    };
  }

  function searchKeys() {
    return {
      braveSearchApiKey: store.data.settings.apiKeys.braveSearchApiKey || process.env.BRAVE_SEARCH_API_KEY || '',
      googleSearchApiKey: store.data.settings.apiKeys.googleSearchApiKey || process.env.GOOGLE_SEARCH_API_KEY || '',
      googleSearchCx: store.data.settings.apiKeys.googleSearchCx || process.env.GOOGLE_SEARCH_CX || '',
    };
  }

  function buildCharacterProfile(req, payload) {
    const name = cleanText(payload.name, 160);
    if (name.length < 2) throw httpError(400, 'Le nom du profil est obligatoire.');
    const sourceValues = Array.isArray(payload.sourceUrls) ? payload.sourceUrls : [payload.sourceUrl];
    const sourceUrls = sourceValues.map(safeHttpUrl).filter(Boolean).slice(0, 5);
    const interests = Array.isArray(payload.interests)
      ? payload.interests.map((item) => cleanText(item, 40)).filter(Boolean).slice(0, 10)
      : [];
    const timestamp = now();
    const realPerson = Boolean(payload.realPerson);
    return {
      id: id('prf'),
      ownerId: null,
      name,
      kind: realPerson ? 'personnalite' : 'personnage',
      category: cleanText(payload.category, 60) || (realPerson ? 'Personnalité publique' : 'Personnage'),
      realPerson,
      simulation: true,
      bio: cleanText(payload.bio, 1000) || 'Profil simulé créé manuellement.',
      location: cleanText(payload.location, 120),
      interests,
      photoUrl: safeImageUrl(payload.photoUrl),
      coverUrl: '',
      sourceUrls,
      createdByProfileId: req.profile.id,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  }

  app.get('/api/health', (req, res) => res.json({ ok: true, service: 'À Deux' }));

  app.post('/api/auth/register', ah(async (req, res) => {
    const username = cleanText(req.body.username, 30).toLowerCase();
    const email = cleanText(req.body.email, 120).toLowerCase();
    const displayName = cleanText(req.body.displayName, 60) || username;
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) {
      throw httpError(400, 'Le nom d’utilisateur doit contenir 3 à 30 caractères valides.');
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw httpError(400, 'Adresse e-mail invalide.');
    if (password.length < 8) throw httpError(400, 'Le mot de passe doit contenir au moins 8 caractères.');
    if (store.data.users.some((user) => user.username === username || user.email === email)) {
      throw httpError(409, 'Ce nom d’utilisateur ou cette adresse e-mail est déjà utilisé.');
    }
    const credentials = auth.hashPassword(password);
    const userId = id('usr');
    const profileId = id('prf');
    const timestamp = now();
    const profile = {
      id: profileId,
      ownerId: userId,
      name: displayName,
      kind: 'utilisateur',
      category: 'Membre',
      realPerson: false,
      simulation: false,
      bio: '',
      location: '',
      interests: [],
      photoUrl: '',
      coverUrl: '',
      sourceUrls: [],
      createdByProfileId: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const user = {
      id: userId,
      username,
      email,
      displayName,
      passwordSalt: credentials.salt,
      passwordHash: credentials.hash,
      profileId,
      isDemo: false,
      createdAt: timestamp,
    };
    store.data.profiles.push(profile);
    store.data.users.push(user);
    const token = auth.createSession(store, user.id);
    await store.save();
    auth.setSessionCookie(req, res, token);
    res.status(201).json({ user: userPayload(user) });
  }));

  app.post('/api/auth/login', ah(async (req, res) => {
    const identifier = cleanText(req.body.identifier || req.body.usernameOrEmail, 120).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = store.data.users.find((item) => item.username === identifier || item.email === identifier);
    if (!user || !auth.verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      throw httpError(401, 'Identifiants incorrects.');
    }
    const token = auth.createSession(store, user.id);
    await store.save();
    auth.setSessionCookie(req, res, token);
    res.json({ user: userPayload(user) });
  }));

  app.post('/api/auth/demo', ah(async (req, res) => {
    const user = store.data.users.find((item) => item.isDemo);
    if (!user) throw httpError(404, 'Le compte de démonstration est introuvable.');
    const token = auth.createSession(store, user.id);
    await store.save();
    auth.setSessionCookie(req, res, token);
    res.json({ user: userPayload(user) });
  }));

  app.post('/api/auth/logout', ah(async (req, res) => {
    auth.removeSession(store, auth.sessionToken(req));
    await store.save();
    auth.clearSessionCookie(req, res);
    res.json({ ok: true });
  }));

  app.get('/api/auth/me', (req, res) => {
    if (!req.user || !req.profile) return res.status(401).json({ error: 'Non connecté.' });
    res.json({ user: userPayload(req.user) });
  });

  app.use('/api', auth.requireAuth);

  app.get('/api/feed', (req, res) => {
    const posts = [...store.data.posts]
      .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
      .slice(0, 100)
      .map((post) => postDTO(post, req.profile.id));
    res.json({ posts });
  });

  app.post('/api/posts', ah(async (req, res) => {
    const body = cleanText(req.body.body, 2000);
    const imageUrl = safeImageUrl(req.body.imageUrl);
    if (!body && !imageUrl) throw httpError(400, 'Écrivez un texte ou ajoutez une image.');
    const post = {
      id: id('post'),
      authorProfileId: req.profile.id,
      body,
      imageUrl,
      createdAt: now(),
      comments: [],
      reactions: [],
    };
    store.data.posts.push(post);
    store.data.follows
      .filter((follow) => follow.followedProfileId === req.profile.id && follow.followerProfileId !== req.profile.id)
      .forEach((follow) => addNotification(store, follow.followerProfileId, 'publication', `${req.profile.name} a publié une nouvelle publication.`, '#feed'));
    await store.save();
    res.status(201).json({ post: postDTO(post, req.profile.id) });
  }));

  app.post('/api/posts/:postId/comments', ah(async (req, res) => {
    const post = findPost(req.params.postId);
    const body = cleanText(req.body.body, 1000);
    if (!body) throw httpError(400, 'Le commentaire ne peut pas être vide.');
    post.comments.push({ id: id('comment'), authorProfileId: req.profile.id, body, createdAt: now() });
    updateRelationship(store, req.profile.id, post.authorProfileId, { affection: 2 }, 'Commentaire publié');
    if (post.authorProfileId !== req.profile.id) {
      addNotification(store, post.authorProfileId, 'commentaire', `${req.profile.name} a commenté votre publication.`, '#feed');
    }
    await store.save();
    res.status(201).json({ post: postDTO(post, req.profile.id) });
  }));

  app.put('/api/posts/:postId/reaction', ah(async (req, res) => {
    const post = findPost(req.params.postId);
    const type = cleanText(req.body.type, 20);
    if (!['like', 'love', 'wow', 'sad', 'angry'].includes(type)) throw httpError(400, 'Réaction invalide.');
    const index = post.reactions.findIndex((reaction) => reaction.profileId === req.profile.id);
    const removing = index >= 0 && post.reactions[index].type === type;
    if (removing) post.reactions.splice(index, 1);
    else if (index >= 0) post.reactions[index].type = type;
    else post.reactions.push({ profileId: req.profile.id, type });
    if (!removing && post.authorProfileId !== req.profile.id) {
      addNotification(store, post.authorProfileId, 'reaction', `${req.profile.name} a réagi à votre publication.`, '#feed');
      const deltas = ['angry', 'sad'].includes(type) ? { affection: -2, rivalry: 3 } : { affection: 1 };
      updateRelationship(store, req.profile.id, post.authorProfileId, deltas, 'Réaction à une publication');
    }
    await store.save();
    res.json({ post: postDTO(post, req.profile.id) });
  }));

  app.delete('/api/posts/:postId', ah(async (req, res) => {
    const post = findPost(req.params.postId);
    if (post.authorProfileId !== req.profile.id) throw httpError(403, 'Vous ne pouvez pas supprimer cette publication.');
    store.data.posts = store.data.posts.filter((item) => item.id !== post.id);
    await store.save();
    res.status(204).end();
  }));

  app.get('/api/profiles/catalogue', (req, res) => {
    const query = normalizeText(req.query.q || '');
    const category = cleanText(req.query.category, 60);
    const profiles = store.data.profiles
      .filter((profile) => profile.ownerId === null)
      .filter((profile) => !category || category === 'Tous' || profile.category === category)
      .filter((profile) => !query || normalizeText(`${profile.name} ${profile.bio} ${(profile.interests || []).join(' ')}`).includes(query))
      .map((profile) => social.publicProfile(store, profile))
      .sort((first, second) => first.name.localeCompare(second.name, 'fr'));
    res.json({ profiles });
  });

  app.get('/api/profiles/:profileId', (req, res) => {
    const profile = social.getProfile(store, req.params.profileId);
    if (!profile) throw httpError(404, 'Profil introuvable.');
    const relationship = social.findRelationship(store, req.profile.id, profile.id);
    const otherProfileId = relationship
      ? relationship.fromProfileId === req.profile.id ? relationship.toProfileId : relationship.fromProfileId
      : null;
    res.json({
      profile: social.publicProfile(store, profile),
      posts: store.data.posts
        .filter((post) => post.authorProfileId === profile.id)
        .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
        .map((post) => postDTO(post, req.profile.id)),
      isFollowing: store.data.follows.some((follow) => follow.followerProfileId === req.profile.id && follow.followedProfileId === profile.id),
      relationship: relationship ? {
        ...relationship,
        otherProfile: social.publicProfile(store, social.getProfile(store, otherProfileId)),
      } : null,
    });
  });

  app.patch('/api/me/profile', ah(async (req, res) => {
    const name = req.body.name !== undefined ? cleanText(req.body.name, 60) : req.profile.name;
    if (!name) throw httpError(400, 'Le nom ne peut pas être vide.');
    req.profile.name = name;
    req.profile.bio = req.body.bio !== undefined ? cleanText(req.body.bio, 1000) : req.profile.bio;
    req.profile.location = req.body.location !== undefined ? cleanText(req.body.location, 120) : req.profile.location;
    if (Array.isArray(req.body.interests)) {
      req.profile.interests = req.body.interests.map((item) => cleanText(item, 40)).filter(Boolean).slice(0, 10);
    }
    if (req.body.photoUrl !== undefined) req.profile.photoUrl = safeImageUrl(req.body.photoUrl);
    if (req.body.coverUrl !== undefined) req.profile.coverUrl = safeImageUrl(req.body.coverUrl);
    req.profile.updatedAt = now();
    req.user.displayName = name;
    await store.save();
    res.json({ user: userPayload(req.user) });
  }));

  app.post('/api/profiles', ah(async (req, res) => {
    const profile = buildCharacterProfile(req, req.body);
    if (store.data.profiles.some((item) => item.ownerId === null && normalizeText(item.name) === normalizeText(profile.name))) {
      throw httpError(409, 'Un profil avec ce nom existe déjà dans le catalogue.');
    }
    store.data.profiles.push(profile);
    await store.save();
    res.status(201).json({ profile: social.publicProfile(store, profile) });
  }));

  app.post('/api/profiles/import', ah(async (req, res) => {
    const existing = store.data.profiles.find((item) => item.ownerId === null && normalizeText(item.name) === normalizeText(req.body.name || ''));
    if (existing) return res.json({ profile: social.publicProfile(store, existing), duplicate: true });
    const profile = buildCharacterProfile(req, req.body);
    store.data.profiles.push(profile);
    await store.save();
    res.status(201).json({ profile: social.publicProfile(store, profile), duplicate: false });
  }));

  app.post('/api/profiles/:profileId/follow', ah(async (req, res) => {
    const profile = social.getProfile(store, req.params.profileId);
    if (!profile) throw httpError(404, 'Profil introuvable.');
    if (profile.id === req.profile.id) throw httpError(400, 'Vous ne pouvez pas vous suivre vous-même.');
    const result = social.toggleFollow(store, req.profile.id, profile.id);
    if (result.created) {
      addNotification(store, profile.id, 'abonnement', `${req.profile.name} a commencé à vous suivre.`, '#catalogue');
      updateRelationship(store, req.profile.id, profile.id, { affection: 3 }, 'Nouvel abonnement');
    } else {
      updateRelationship(store, req.profile.id, profile.id, { rivalry: 1 }, 'Abonnement retiré');
    }
    await store.save();
    res.json({ following: result.following, profile: social.publicProfile(store, profile) });
  }));

  app.get('/api/search/characters', ah(async (req, res) => {
    const result = await searchCharacters(cleanText(req.query.q, 120), searchKeys());
    res.json(result);
  }));

  app.get('/api/conversations', (req, res) => {
    const conversations = store.data.conversations
      .filter((conversation) => conversation.participantProfileIds.includes(req.profile.id))
      .sort((first, second) => new Date(second.updatedAt) - new Date(first.updatedAt))
      .map((conversation) => social.conversationDTO(store, conversation, req.profile.id));
    res.json({ conversations });
  });

  app.post('/api/conversations', ah(async (req, res) => {
    const profile = social.getProfile(store, req.body.profileId);
    if (!profile) throw httpError(404, 'Profil introuvable.');
    if (profile.id === req.profile.id) throw httpError(400, 'Vous ne pouvez pas vous envoyer un message à vous-même.');
    let conversation = social.conversationBetween(store, req.profile.id, profile.id);
    if (!conversation) {
      conversation = {
        id: id('conv'),
        participantProfileIds: [req.profile.id, profile.id],
        messages: [],
        context: { lastTopic: '', messageCount: 0 },
        createdAt: now(),
        updatedAt: now(),
      };
      store.data.conversations.push(conversation);
      await store.save();
    }
    res.status(201).json({ conversation: social.conversationDTO(store, conversation, req.profile.id) });
  }));

  app.get('/api/conversations/:conversationId', (req, res) => {
    const conversation = findConversation(req.params.conversationId, req.profile.id);
    res.json({ conversation: social.conversationDTO(store, conversation, req.profile.id) });
  });

  app.post('/api/conversations/:conversationId/messages', ah(async (req, res) => {
    const conversation = findConversation(req.params.conversationId, req.profile.id);
    const body = cleanText(req.body.body, 2000);
    if (!body) throw httpError(400, 'Le message ne peut pas être vide.');
    const otherProfileId = conversation.participantProfileIds.find((profileId) => profileId !== req.profile.id);
    const otherProfile = social.getProfile(store, otherProfileId);
    if (!otherProfile) throw httpError(404, 'Personnage introuvable.');
    conversation.messages.push({ id: id('msg'), senderProfileId: req.profile.id, body, createdAt: now() });
    conversation.context = {
      lastTopic: extractTopic(body) || conversation.context?.lastTopic || '',
      messageCount: conversation.messages.length,
    };
    const replyBody = generateReply(otherProfile, conversation, body, req.profile.name);
    conversation.messages.push({ id: id('msg'), senderProfileId: otherProfile.id, body: replyBody, createdAt: now() });
    conversation.updatedAt = now();
    const negative = /déteste|horrible|nul|je te déteste/.test(normalizeText(body));
    updateRelationship(store, req.profile.id, otherProfile.id, negative ? { affection: -3, rivalry: 5 } : { affection: 2 }, 'Message privé');
    const otherUser = store.data.users.find((user) => user.profileId === otherProfile.id);
    if (otherUser) addNotification(store, otherProfile.id, 'message', `${req.profile.name} vous a envoyé un message.`, '#messages');
    await store.save();
    const reply = conversation.messages[conversation.messages.length - 1];
    res.status(201).json({
      conversation: social.conversationDTO(store, conversation, req.profile.id),
      reply: { ...reply, sender: social.publicProfile(store, otherProfile) },
    });
  }));

  app.get('/api/relationships', (req, res) => {
    const relationships = store.data.relationships
      .filter((relationship) => relationship.fromProfileId === req.profile.id || relationship.toProfileId === req.profile.id)
      .map((relationship) => {
        const otherProfileId = relationship.fromProfileId === req.profile.id ? relationship.toProfileId : relationship.fromProfileId;
        return { ...relationship, otherProfile: social.publicProfile(store, social.getProfile(store, otherProfileId)) };
      });
    res.json({ relationships });
  });

  app.get('/api/world', (req, res) => {
    const events = store.data.events
      .map((event) => ({
        ...event,
        place: store.data.places.find((place) => place.id === event.placeId) || null,
        creator: social.publicProfile(store, social.getProfile(store, event.createdByProfileId)),
        attendees: event.attendees.map((profileId) => social.publicProfile(store, social.getProfile(store, profileId))).filter(Boolean),
        isAttending: event.attendees.includes(req.profile.id),
      }))
      .sort((first, second) => new Date(first.date) - new Date(second.date));
    res.json({ places: store.data.places, events });
  });

  app.post('/api/events', ah(async (req, res) => {
    const title = cleanText(req.body.title, 160);
    const description = cleanText(req.body.description, 1000);
    const date = cleanText(req.body.date, 60);
    const place = store.data.places.find((item) => item.id === req.body.placeId);
    if (!title || !place || Number.isNaN(new Date(date).getTime())) throw httpError(400, 'Titre, lieu et date valides sont obligatoires.');
    const event = {
      id: id('event'),
      placeId: place.id,
      title,
      description,
      date: new Date(date).toISOString(),
      createdByProfileId: req.profile.id,
      attendees: [req.profile.id],
      createdAt: now(),
    };
    store.data.events.push(event);
    await store.save();
    res.status(201).json({ event });
  }));

  app.post('/api/events/:eventId/toggle-attendance', ah(async (req, res) => {
    const event = store.data.events.find((item) => item.id === req.params.eventId);
    if (!event) throw httpError(404, 'Événement introuvable.');
    const index = event.attendees.indexOf(req.profile.id);
    const attending = index === -1;
    if (attending) event.attendees.push(req.profile.id);
    else event.attendees.splice(index, 1);
    if (attending && event.createdByProfileId !== req.profile.id) {
      addNotification(store, event.createdByProfileId, 'evenement', `${req.profile.name} participera à « ${event.title} ».`, '#monde');
      updateRelationship(store, req.profile.id, event.createdByProfileId, { affection: 2 }, 'Participation à un événement');
    }
    await store.save();
    res.json({ isAttending: attending, attendees: event.attendees });
  }));

  app.get('/api/notifications', (req, res) => {
    const notifications = store.data.notifications
      .filter((notification) => notification.recipientProfileId === req.profile.id)
      .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
      .slice(0, 100);
    res.json({ notifications, unreadCount: notifications.filter((notification) => !notification.read).length });
  });

  app.patch('/api/notifications/:notificationId/read', ah(async (req, res) => {
    const notification = store.data.notifications.find((item) => item.id === req.params.notificationId && item.recipientProfileId === req.profile.id);
    if (!notification) throw httpError(404, 'Notification introuvable.');
    notification.read = true;
    await store.save();
    res.json({ ok: true });
  }));

  app.post('/api/notifications/read-all', ah(async (req, res) => {
    store.data.notifications
      .filter((notification) => notification.recipientProfileId === req.profile.id)
      .forEach((notification) => { notification.read = true; });
    await store.save();
    res.json({ ok: true });
  }));

  app.get('/api/settings', (req, res) => res.json({ settings: settingsDTO() }));

  app.patch('/api/settings', ah(async (req, res) => {
    const keys = req.body.apiKeys || {};
    ['braveSearchApiKey', 'googleSearchApiKey', 'googleSearchCx'].forEach((key) => {
      if (typeof keys[key] === 'string' && keys[key].trim()) {
        store.data.settings.apiKeys[key] = keys[key].trim();
      }
    });
    if (req.body.simulation) {
      if (typeof req.body.simulation.autoPost === 'boolean') store.data.settings.simulation.autoPost = req.body.simulation.autoPost;
      if (req.body.simulation.intervalMinutes !== undefined) {
        store.data.settings.simulation.intervalMinutes = clamp(Number.parseInt(req.body.simulation.intervalMinutes, 10) || 60, 1, 10080);
      }
    }
    await store.save();
    res.json({ settings: settingsDTO() });
  }));

  app.post('/api/simulation/run', ah(async (req, res) => {
    const result = await runSimulation(store, req.user.id);
    res.json(result);
  }));

  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Route API introuvable.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status || (error.type === 'entity.too.large' ? 413 : 500);
    if (status >= 500) console.error(error);
    res.status(status).json({ error: status >= 500 ? 'Une erreur interne est survenue.' : error.message });
  });
  return app;
}

module.exports = { createApp };
