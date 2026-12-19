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
  const posts = store.data.posts.filter((post) => post.authorProfileId === profile.id).length;
  return {
    id: profile.id,
    name: profile.name,
    kind: profile.kind,
    category: profile.category,
    realPerson: Boolean(profile.realPerson),
    simulation: Boolean(profile.simulation),
    bio: profile.bio || '',
    location: profile.location || '',
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    photoUrl: profile.photoUrl || '',
    coverUrl: profile.coverUrl || '',
    sourceUrls: Array.isArray(profile.sourceUrls) ? profile.sourceUrls : [],
    createdByProfileId: profile.createdByProfileId || null,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    counts: { followers, following, posts },
  };
}

function relationshipStatus(affection, rivalry) {
  if (rivalry >= 60) return 'rivalité';
  if (affection >= 60) return 'affection';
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
      rivalry: 0,
      status: 'neutral',
      history: [],
      createdAt: now(),
      updatedAt: now(),
    };
    store.data.relationships.push(relationship);
  }
  relationship.affection = clamp(relationship.affection + (deltas.affection || 0), 0, 100);
  relationship.rivalry = clamp(relationship.rivalry + (deltas.rivalry || 0), 0, 100);
  relationship.status = relationshipStatus(relationship.affection, relationship.rivalry);
  relationship.lastInteractionAt = now();
  relationship.updatedAt = now();
  relationship.history.push({
    at: now(),
    reason,
    affectionDelta: deltas.affection || 0,
    rivalryDelta: deltas.rivalry || 0,
  });
  relationship.history = relationship.history.slice(-30);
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
  relationshipStatus,
  findRelationship,
  updateRelationship,
  addNotification,
  toggleFollow,
  conversationBetween,
  conversationDTO,
};
