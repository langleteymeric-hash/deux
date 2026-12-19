const { id, now, cleanText, normalizeText } = require('./utils');
const {
  getProfile,
  getUser,
  canRomance,
  updateRelationship,
  addNotification,
  toggleFollow,
  conversationBetween,
} = require('./social');
const { generateConversationResponse } = require('./ai');

const STOP_WORDS = new Set([
  'bonjour', 'salut', 'cest', 'cet', 'cette', 'avec', 'pour', 'dans', 'vous', 'votre', 'nos', 'notre',
  'comme', 'mais', 'dont', 'sur', 'unter', 'une', 'des', 'les', 'aux', 'au', 'du', 'le', 'la', 'les',
  'est', 'sont', 'etre', 'avoir', 'fait', 'faire', 'très', 'plus', 'tout', 'toute', 'tous', 'toutes',
]);

function extractTopic(message) {
  const words = normalizeText(message)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !STOP_WORDS.has(word));
  return words[0] || '';
}

function generateReply(profile, conversation, userMessage, targetName = 'Camille') {
  const text = normalizeText(userMessage);
  const interests = Array.isArray(profile.interests) && profile.interests.length
    ? profile.interests
    : ['les rencontres', 'les histoires'];
  const topic = extractTopic(userMessage) || conversation.context?.lastTopic || interests[0];
  const previousTopic = conversation.context?.lastTopic;
  const messageCount = (conversation.messages || []).length;
  if (/bonjour|salut|hello|coucou/.test(text) && messageCount <= 2) {
    return `Bonjour ${targetName} ! Ravie de parler avec toi dans cet univers simulé. Qu’aimes-tu parmi ${interests.join(' et ')} ?`;
  }
  if (/comment ca va|comment vas|ca va/.test(text)) {
    return 'Ça va très bien, merci ! J’ai envie de découvrir de nouvelles histoires avec toi.';
  }
  if (/merci/.test(text)) {
    return 'Avec plaisir ! C’est un vrai plaisir d’échanger avec toi.';
  }
  if (/film|cinema|serie/.test(text)) {
    return `Le cinéma me passionne, surtout les histoires qui nous font réfléchir. Toi, quel film te marque le plus ?`;
  }
  if (/musique|chanson|chant/.test(text)) {
    return `La musique crée des moments inoubliables. J’adore échanger sur les chansons qui nous ressemblent.`;
  }
  if (/rencontrer|rendez.?vous|sortie|rencard|date/.test(text)) {
    return 'Avec plaisir ! On pourrait se retrouver au Café Lumière ou au Parc des Rives. Qu’est-ce qui te tente ?';
  }
  if (/raconte|parle|parles|quel|quelle|comment/.test(text)) {
    return `Dans notre simulation, ${profile.name} aime ${interests.join(', ')}. ${profile.bio || 'J’ai hâte de faire ta connaissance.'}`;
  }
  const memory = previousTopic && previousTopic !== topic
    ? ` Je me souviens aussi de notre échange sur « ${previousTopic} ».`
    : '';
  return `Je retiens ce que tu dis sur « ${topic} ».${memory} Raconte-m'en davantage : qu’est-ce qui te plaît dans ce sujet ?`;
}

function addReaction(post, profileId, type) {
  const existing = post.reactions.find((reaction) => reaction.profileId === profileId);
  if (existing) existing.type = type;
  else post.reactions.push({ profileId, type });
}

async function runSimulation(store, targetUserId = null) {
  const targetUser = targetUserId
    ? getUser(store, targetUserId)
    : store.data.users.find((user) => user.isDemo) || store.data.users[0];
  if (!targetUser) return { action: 'aucun', message: 'Aucun utilisateur à simuler.' };
  const targetProfile = getProfile(store, targetUser.profileId);
  const characters = store.data.profiles.filter((profile) => profile.ownerId === null && profile.id !== targetProfile.id);
  if (!characters.length || !targetProfile) return { action: 'aucun', message: 'Aucun personnage disponible.' };
  const count = store.data.meta.simulationCount || 0;
  const action = count % 7;
  const character = characters[count % characters.length];
  let description = '';
  if (action === 0) {
    const templates = [
      'Simulation — Une nouvelle journée commence avec l’envie de créer des liens.',
      'Simulation — Quel livre ou quel film vous fait voyager en ce moment ?',
      'Simulation — Je pense organiser une petite rencontre entre passionnés.',
      'Simulation — La musique adoucit nos journées et inspire nos conversations.',
    ];
    const images = [
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=80',
      '',
    ];
    store.data.posts.push({
      id: id('post'),
      authorProfileId: character.id,
      body: templates[count % templates.length],
      imageUrl: images[count % images.length],
      createdAt: now(),
      comments: [],
      reactions: [],
    });
    description = `${character.name} a publié une nouvelle publication simulée.`;
  } else if (action === 1 && store.data.posts.length) {
    const post = store.data.posts[count % store.data.posts.length];
    const bodies = ['Je suis tout à fait d’accord avec cette idée.', 'Quelle belle perspective !', 'Cela donne envie d’en discuter autour d’un café.'];
    post.comments.push({
      id: id('comment'),
      authorProfileId: character.id,
      body: bodies[count % bodies.length],
      createdAt: now(),
    });
    updateRelationship(store, character.id, post.authorProfileId, { affection: 2 }, 'Commentaire simulé');
    if (post.authorProfileId === targetProfile.id) {
      addNotification(store, targetProfile.id, 'commentaire', `${character.name} a commenté votre publication.`, '#feed');
    }
    description = `${character.name} a commenté une publication.`;
  } else if (action === 2 && store.data.posts.length) {
    const post = store.data.posts[(count + 2) % store.data.posts.length];
    addReaction(post, character.id, count % 2 ? 'love' : 'like');
    updateRelationship(store, character.id, post.authorProfileId, { affection: 1 }, 'Réaction simulée');
    if (post.authorProfileId === targetProfile.id) {
      addNotification(store, targetProfile.id, 'reaction', `${character.name} a réagi à votre publication.`, '#feed');
    }
    description = `${character.name} a réagi à une publication.`;
  } else if (action === 3) {
    const shouldFollowTarget = count % 2 === 1;
    const result = shouldFollowTarget
      ? toggleFollow(store, character.id, targetProfile.id)
      : toggleFollow(store, targetProfile.id, character.id);
    if (result.created) {
      updateRelationship(store, character.id, targetProfile.id, { affection: 3 }, 'Nouvel abonnement simulé');
      if (shouldFollowTarget) {
        addNotification(store, targetProfile.id, 'abonnement', `${character.name} a commencé à vous suivre.`, '#catalogue');
      }
    }
    description = result.created ? `${character.name} a créé un nouvel abonnement simulé.` : 'Un abonnement simulé a été retiré.';
  } else if (action === 4 && characters.length > 1) {
    const other = characters[(count + 1) % characters.length];
    updateRelationship(store, character.id, other.id, { affection: 4, rivalry: count % 3 === 0 ? 2 : 0 }, 'Évolution simulée d’une relation');
    description = `${character.name} et ${other.name} ont fait évoluer leur relation simulée.`;
  } else if (action === 5) {
    let conversation = conversationBetween(store, targetProfile.id, character.id);
    if (!conversation) {
      conversation = {
        id: id('conv'),
        participantProfileIds: [targetProfile.id, character.id],
        messages: [],
        context: { lastTopic: '', messageCount: 0 },
        createdAt: now(),
        updatedAt: now(),
      };
      store.data.conversations.push(conversation);
    }
    const aiResult = await generateConversationResponse({
      profile: character,
      conversation,
      userMessage: 'Raconte-moi ta journée et tes passions.',
      targetName: targetProfile.name,
      apiKey: store.data.settings.apiKeys.aiApiKey || process.env.MISTRAL_API_KEY || '',
      baseUrl: store.data.settings.apiKeys.aiBaseUrl || process.env.MISTRAL_API_BASE_URL || '',
    });
    let body = aiResult.body;
    const normalizedBody = normalizeText(body);
    if (/sexe|nu|intime|bain ensemble/.test(normalizedBody) || (!canRomance(store, character.id, targetProfile.id) && /amour|amoureuse|rencard/.test(normalizedBody))) {
      body = 'Parlons de nos passions et organisons une rencontre amicale au Café Lumière.';
    }
    conversation.messages.push({ id: id('msg'), senderProfileId: character.id, body, choices: aiResult.choices, aiMode: aiResult.mode, createdAt: now() });
    conversation.context = { ...conversation.context, lastTopic: extractTopic(body) || character.interests?.[0] || '', messageCount: conversation.messages.length, aiMode: aiResult.mode };
    conversation.updatedAt = now();
    updateRelationship(store, character.id, targetProfile.id, { affection: 2 }, 'Message simulé');
    addNotification(store, targetProfile.id, 'message', `${character.name} vous a envoyé un message.`, '#messages');
    description = `${character.name} vous a écrit un message simulé.`;
  } else if (store.data.events.length) {
    const event = store.data.events[count % store.data.events.length];
    if (!event.attendees.includes(character.id)) event.attendees.push(character.id);
    updateRelationship(store, character.id, event.createdByProfileId, { affection: 2 }, 'Participation simulée à un événement');
    if (event.attendees.includes(targetProfile.id)) {
      addNotification(store, targetProfile.id, 'evenement', `${character.name} participera à « ${event.title} ».`, '#monde');
    }
    description = `${character.name} participera à « ${event.title} ».`;
  } else {
    updateRelationship(store, character.id, targetProfile.id, { affection: 1 }, 'Interaction simulée');
    description = `${character.name} a interagi avec vous.`;
  }
  store.data.meta.simulationCount = count + 1;
  store.data.meta.lastSimulationAt = now();
  await store.save();
  return { action, message: description };
}

module.exports = { runSimulation, generateReply, extractTopic };
