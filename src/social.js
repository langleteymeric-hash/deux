const { id, now, clamp } = require('./utils');

function getProfile(store, profileId) {
  return store.data.profiles.find((profile) => profile.id === profileId) || null;
}

function getUser(store, userId) {
  return store.data.users.find((user) => user.id === userId) || null;
}

function publicProfile(store, profile) {
  if (!profile) return null;
  const followers = store.data.follows.filter((item) => item.followedProfileId === profile.id).length;
  const following = store.data.follows.filter((item) => item.followerProfileId === profile.id).length;
  const authorPosts = store.data.posts.filter((post) => post.authorProfileId === profile.id);
  const likes = authorPosts.reduce((total, post) => total + post.reactions.filter((reaction) => ['like', 'love'].includes(reaction.type)).length, 0);
  return {
    id: profile.id,
    name: profile.name,
    nickname: profile.nickname || '',
    kind: profile.kind,
    category: profile.category,
    realPerson: Boolean(profile.realPerson),
    simulation: Boolean(profile.simulation),
    adult: Boolean(profile.adult),
    allowRomance: Boolean(profile.allowRomance) && !profile.realPerson,
    bio: profile.bio || '',
    personality: profile.personality || '',
    communicationStyle: profile.communicationStyle || '',
    history: profile.history || profile.bio || '',
    location: profile.location || '',
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    photoUrl: profile.photoUrl || '',
    coverUrl: profile.coverUrl || '',
    gallery: Array.isArray(profile.gallery) ? profile.gallery : [],
    work: profile.work || '',
    sourceUrls: Array.isArray(profile.sourceUrls) ? profile.sourceUrls : [],
    createdByProfileId: profile.createdByProfileId || null,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    counts: { followers, following, posts: authorPosts.length, likes },
  };
}

function canRomance(store, firstProfileId, secondProfileId) {
  const first = getProfile(store, firstProfileId);
  const second = getProfile(store, secondProfileId);
  if (!first || !second || first.realPerson || second.realPerson) return false;
  return Boolean(first.adult && second.adult && first.allowRomance && second.allowRomance);
}

function relationshipStatus(affection, rivalry, confidence = 0, romanceAllowed = false) {
  if (rivalry >= 60) return 'rivalité';
  if (romanceAllowed && affection >= 70 && confidence >= 50) return 'amoureux';
  if (affection >= 25) return 'ami';
  return 'neutral';
}

function findRelationship(store, firstProfileId, secondProfileId) {
  return store.data.relationships.find((relationship) =>
    (relationship.fromProfileId === firstProfileId && relationship.toProfileId === secondProfileId) ||
    (relationship.fromProfileId === secondProfileId && relationship.toProfileId === firstProfileId),
  ) || null;
}

function updateRelationship(store, firstProfileId, secondProfileId, deltas, reason) {
  if (firstProfileId === secondProfileId) return null;
  let relationship = findRelationship(store, firstProfileId, secondProfileId);
  if (!relationship) {
    relationship = {
      id: id('relation'),
      fromProfileId: firstProfileId,
      toProfileId: secondProfileId,
      affection: 0,
      confidence: 0,
      attachement: 0,
      jalousie: 0,
      rivalry: 0,
      status: 'neutral',
      history: [],
      createdAt: now(),
      updatedAt: now(),
    };
    store.data.relationships.push(relationship);
  }
  const previousStatus = relationship.status;
  relationship.affection = clamp(relationship.affection + (deltas.affection || 0), 0, 100);
  relationship.confidence = clamp((relationship.confidence || 0) + (deltas.confidence || 0), 0, 100);
  relationship.attachement = clamp((relationship.attachement || 0) + (deltas.attachement || 0), 0, 100);
  relationship.jalousie = clamp((relationship.jalousie || 0) + (deltas.jalousie || 0), 0, 100);
  relationship.rivalry = clamp(relationship.rivalry + (deltas.rivalry || 0), 0, 100);
  relationship.status = relationshipStatus(relationship.affection, relationship.rivalry, relationship.confidence, canRomance(store, firstProfileId, secondProfileId));
  relationship.lastInteractionAt = now();
  relationship.updatedAt = now();
  relationship.history.push({
    at: now(),
    reason,
    affectionDelta: deltas.affection || 0,
    confidenceDelta: deltas.confidence || 0,
    attachementDelta: deltas.attachement || 0,
    jealousyDelta: deltas.jalousie || 0,
    rivalryDelta: deltas.rivalry || 0,
  });
  relationship.history = relationship.history.slice(-30);
  if (previousStatus !== relationship.status && ['amoureux', 'rivalité'].includes(relationship.status)) {
    const first = getProfile(store, firstProfileId);
    const second = getProfile(store, secondProfileId);
    addNotification(store, firstProfileId, 'relation', `Votre relation avec ${second.name} est maintenant « ${relationship.status} ».`, '#profile');
    addNotification(store, secondProfileId, 'relation', `Votre relation avec ${first.name} est maintenant « ${relationship.status} ».`, '#profile');
  }
  return relationship;
}

function addNotification(store, recipientProfileId, type, body, link = '#notifications') {
  if (!recipientProfileId) return null;
  const notification = {
    id: id('notif'),
    recipientProfileId,
    type,
    body,
    link,
    read: false,
    createdAt: now(),
  };
  store.data.notifications.push(notification);
  return notification;
}

function toggleFollow(store, followerProfileId, followedProfileId) {
  if (followerProfileId === followedProfileId) return { following: false, created: false };
  const index = store.data.follows.findIndex((item) =>
    item.followerProfileId === followerProfileId && item.followedProfileId === followedProfileId,
  );
  if (index >= 0) {
    store.data.follows.splice(index, 1);
    return { following: false, created: false };
  }
  store.data.follows.push({
    id: id('follow'),
    followerProfileId,
    followedProfileId,
    createdAt: now(),
  });
  return { following: true, created: true };
}

function isFavorite(store, userProfileId, profileId) {
  return (store.data.favorites || []).some((item) => item.userProfileId === userProfileId && item.profileId === profileId);
}

function toggleFavorite(store, userProfileId, profileId) {
  if (userProfileId === profileId) return { favorite: false, created: false };
  store.data.favorites = store.data.favorites || [];
  const index = store.data.favorites.findIndex((item) => item.userProfileId === userProfileId && item.profileId === profileId);
  if (index >= 0) {
    store.data.favorites.splice(index, 1);
    return { favorite: false, created: false };
  }
  store.data.favorites.push({ id: id('favorite'), userProfileId, profileId, createdAt: now() });
  return { favorite: true, created: true };
}

function conversationBetween(store, firstProfileId, secondProfileId) {
  return store.data.conversations.find((conversation) => {
    const participants = conversation.participantProfileIds || [];
    return participants.length === 2 && participants.includes(firstProfileId) && participants.includes(secondProfileId);
  }) || null;
}

function conversationDTO(store, conversation, currentProfileId) {
  const otherId = (conversation.participantProfileIds || []).find((profileId) => profileId !== currentProfileId);
  const other = getProfile(store, otherId);
  const messages = (conversation.messages || []).map((message) => ({
    ...message,
    sender: publicProfile(store, getProfile(store, message.senderProfileId)),
  }));
  return {
    id: conversation.id,
    participant: publicProfile(store, other),
    messages,
    context: conversation.context || {},
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    lastMessage: messages[messages.length - 1] || null,
  };
}

module.exports = {
  getProfile,
  getUser,
  publicProfile,
  canRomance,
  relationshipStatus,
  findRelationship,
  updateRelationship,
  addNotification,
  toggleFollow,
  isFavorite,
  toggleFavorite,
  conversationBetween,
  conversationDTO,
};
