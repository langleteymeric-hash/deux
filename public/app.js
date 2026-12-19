const state = {
  user: null,
  view: 'feed',
  feed: [],
  catalogue: [],
  catalogueQuery: '',
  category: 'Tous',
  searchResults: [],
  searchWarnings: [],
  searchVariants: [],
  searchPerformed: false,
  conversations: [],
  activeConversationId: null,
  notifications: [],
  unreadCount: 0,
  world: { places: [], events: [] },
  discover: { suggestedProfiles: [], popularPosts: [], followingPosts: [], trending: [] },
  favorites: [],
  subscriptions: [],
  activity: [],
  relationships: [],
  settings: null,
  modalProfileId: null,
};

const views = ['feed', 'discover', 'catalogue', 'messages', 'favorites', 'subscriptions', 'world', 'notifications', 'profile', 'settings'];
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

async function api(path, options = {}) {
  const config = {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  };
  if (config.body && typeof config.body !== 'string') config.body = JSON.stringify(config.body);
  const response = await fetch(path, config);
  if (response.status === 204) return null;
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/auth/')) showAuth();
    throw new Error(data.error || `Erreur ${response.status}.`);
  }
  return data;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function safeUrl(value) {
  if (typeof value !== 'string') return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value)) return value;
  return '';
}

function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || '?';
}

function avatar(profile, size = '') {
  const image = safeUrl(profile?.photoUrl);
  return `<div class="avatar ${size}">${image ? `<img src="${esc(image)}" alt="" loading="lazy">` : esc(initials(profile?.name))}</div>`;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function timeAgo(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
  if (Math.abs(seconds) < 60) return formatter.format(seconds, 'second');
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return formatter.format(days, 'day');
  return formatDate(value);
}

function toast(message, type = 'success') {
  const element = document.createElement('div');
  element.className = `toast ${type === 'error' ? 'error' : ''}`;
  element.textContent = message;
  $('#toast-container').append(element);
  setTimeout(() => element.remove(), 4500);
}

function showAuth() {
  state.user = null;
  $('#auth-view').classList.remove('hidden');
  $('#app-view').classList.add('hidden');
  hideModal();
}

function showApp() {
  $('#auth-view').classList.add('hidden');
  $('#app-view').classList.remove('hidden');
  updateSidebarUser();
}

function updateSidebarUser() {
  if (!state.user) return;
  $('#sidebar-user').innerHTML = `${avatar(state.user.profile)}<div><strong>${esc(state.user.displayName)}</strong><small class="muted">@${esc(state.user.username)}</small></div>`;
}

function updateNotificationBadge() {
  ['nav-notification-badge', 'top-notification-badge'].forEach((id) => {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = state.unreadCount;
    element.classList.toggle('hidden', state.unreadCount === 0);
  });
}

async function setView(view) {
  state.view = views.includes(view) ? view : 'feed';
  history.replaceState(null, '', `#${state.view}`);
  $$('.nav-button, .mobile-nav button').forEach((button) => button.classList.toggle('active', button.dataset.view === state.view));
  await renderRoute(state.view);
}

async function renderRoute(view) {
  $('#main-content').innerHTML = '<div class="card empty-state">Chargement…</div>';
  try {
    await loadView(view);
  } catch (error) {
    toast(error.message, 'error');
    $('#main-content').innerHTML = `<div class="card empty-state"><h3>Impossible de charger cette page</h3><p>${esc(error.message)}</p></div>`;
  }
}

async function loadView(view) {
  if (view === 'feed') {
    const data = await api('/api/feed');
    state.feed = data.posts;
    renderFeed();
  } else if (view === 'discover') {
    state.discover = await api('/api/discover');
    renderDiscover();
  } else if (view === 'catalogue') {
    await loadCatalogue();
  } else if (view === 'messages') {
    await loadConversations();
    renderMessages();
  } else if (view === 'favorites') {
    state.favorites = (await api('/api/favorites')).profiles;
    renderFavorites();
  } else if (view === 'subscriptions') {
    state.subscriptions = (await api('/api/subscriptions')).profiles;
    renderSubscriptions();
  } else if (view === 'world') {
    await loadWorld();
    renderWorld();
  } else if (view === 'notifications') {
    await loadNotifications();
    renderNotifications();
  } else if (view === 'profile') {
    const [relationshipData, activityData] = await Promise.all([api('/api/relationships'), api('/api/me/activity')]);
    state.relationships = relationshipData.relationships;
    state.activity = activityData.activities;
    renderProfile();
  } else if (view === 'settings') {
    const data = await api('/api/settings');
    state.settings = data.settings;
    renderSettings();
  }
}

async function enterApp(user) {
  state.user = user;
  state.activeConversationId = null;
  state.searchPerformed = false;
  state.searchResults = [];
  showApp();
  const initialView = location.hash.replace('#', '');
  await setView(views.includes(initialView) ? initialView : 'feed');
  loadNotifications().catch(() => {});
}

function updatePostEverywhere(post) {
  [state.feed, state.discover.popularPosts, state.discover.followingPosts].forEach((collection) => {
    const index = collection.findIndex((item) => item.id === post.id);
    if (index >= 0) collection[index] = post;
  });
}

function refreshPostsView() {
  if (state.view === 'feed') renderFeed();
  else if (state.view === 'discover') renderDiscover();
}

function commentCard(comment, postId) {
  return `<div class="comment">${avatar(comment.author, 'avatar-small')}<div class="comment-bubble"><strong>${esc(comment.author?.name || 'Profil')}</strong>${comment.parentCommentId ? '<small class="muted">↳ Réponse à un commentaire</small>' : ''}<p>${esc(comment.body)}</p><button class="btn btn-ghost btn-small" data-action="reply-comment" data-post-id="${esc(postId)}" data-comment-id="${esc(comment.id)}">Répondre</button></div></div>`;
}

function postCard(post) {
  const author = post.author || { id: '', name: 'Profil supprimé', simulation: false };
  const reactions = [
    ['like', '👍', 'J’aime'],
    ['love', '❤️', 'J’adore'],
    ['wow', '😮', 'Waouh'],
    ['sad', '😢', 'Triste'],
    ['angry', '😡', 'En colère'],
  ];
  return `<article class="card post-card">
    <div class="post-header">
      <button class="profile-link" data-action="open-profile" data-id="${esc(author.id)}">
        ${avatar(author)}
        <span><strong>${esc(author.name)}</strong><small>${timeAgo(post.createdAt)} · ${esc(author.category || '')}</small></span>
      </button>
      ${author.simulation ? '<span class="badge badge-accent">Simulation</span>' : ''}
      ${post.canDelete ? `<div class="form-actions"><button class="btn btn-ghost btn-small" data-action="edit-post" data-id="${esc(post.id)}">Modifier</button><button class="btn btn-ghost btn-small" data-action="delete-post" data-id="${esc(post.id)}">Supprimer</button></div>` : ''}
    </div>
    ${post.body ? `<p class="post-body">${esc(post.body).replace(/\n/g, '<br>')}</p>` : ''}
    ${post.imageUrl ? `<img class="post-image" src="${esc(safeUrl(post.imageUrl))}" alt="Image de la publication" loading="lazy">` : ''}
    <div class="reaction-bar">
      ${reactions.map(([type, emoji, label]) => `<button class="reaction-button ${post.userReaction === type ? 'active' : ''}" data-action="react" data-post-id="${esc(post.id)}" data-type="${type}">${emoji} ${label}${post.reactionCounts[type] ? ` · ${post.reactionCounts[type]}` : ''}</button>`).join('')}
    </div>
    <div class="post-footer">
      <button class="btn btn-ghost btn-small" data-action="toggle-comments" data-id="${esc(post.id)}">💬 Commentaires (${post.comments.length})</button>
      <span class="muted small">${post.comments.length} commentaire${post.comments.length > 1 ? 's' : ''}</span>
    </div>
    <div id="comments-${esc(post.id)}" class="comments hidden">
      ${post.comments.map((comment) => commentCard(comment, post.id)).join('')}
      <form class="comment-form" data-form="comment" data-post-id="${esc(post.id)}">
        <input name="body" required maxlength="1000" placeholder="Écrivez un commentaire…" aria-label="Commentaire">
        <button class="btn btn-primary btn-small" type="submit">Envoyer</button>
      </form>
    </div>
  </article>`;
}

function openEditPost(postId) {
  const post = [...state.feed, ...state.discover.popularPosts, ...state.discover.followingPosts].find((item) => item.id === postId);
  if (!post) return toast('Publication introuvable.', 'error');
  showModal(`<h2>Modifier la publication</h2><form class="modal-form" data-form="edit-post" data-post-id="${esc(post.id)}">
    <label class="form-field">Texte<textarea name="body" maxlength="2000">${esc(post.body)}</textarea></label>
    <label class="form-field">Image — URL<input type="text" inputmode="url" name="imageUrl" value="${esc(post.imageUrl)}"></label>
    <div class="form-actions"><button class="btn btn-primary" type="submit">Enregistrer</button><button class="btn btn-ghost" type="button" data-action="close-modal">Annuler</button></div>
  </form>`);
}

function renderFeed() {
  $('#main-content').innerHTML = `
    <div class="page-header">
      <div><h1>Votre fil d’actualité</h1><p>Publications, photos, commentaires et réactions de votre monde simulé.</p></div>
      <button class="btn btn-secondary" data-action="run-simulation">✨ Faire vivre le monde</button>
    </div>
    <form class="card feed-composer" data-form="create-post">
      <textarea name="body" maxlength="2000" placeholder="Partagez une pensée, une photo ou une rencontre…"></textarea>
      <div class="composer-tools">
        <input type="text" inputmode="url" name="imageUrl" data-image-target="post-image-url" placeholder="URL d’une image (facultatif)">
        <label class="btn btn-secondary btn-small file-label">📷 Choisir une image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-file-image data-image-target="post-image-url"></label>
        <button class="btn btn-primary" type="submit">Publier</button>
      </div>
    </form>
    <div class="feed-list">${state.feed.length ? state.feed.map(postCard).join('') : '<div class="card empty-state"><h3>Votre fil est encore vide</h3><p>Publiez votre première pensée ou faites vivre le monde.</p></div>'}</div>`;
}

async function loadCatalogue() {
  const parameters = new URLSearchParams();
  if (state.catalogueQuery) parameters.set('q', state.catalogueQuery);
  if (state.category && state.category !== 'Tous') parameters.set('category', state.category);
  const data = await api(`/api/profiles/catalogue?${parameters.toString()}`);
  state.catalogue = data.profiles;
  renderCatalogue();
}

function profileCard(profile) {
  return `<button class="card profile-card" data-action="open-profile" data-id="${esc(profile.id)}">
    <div class="profile-card-top">${avatar(profile)}<div><h3>${esc(profile.name)}</h3><span class="badge">${esc(profile.category)}</span></div></div>
    <p>${esc(profile.bio || 'Profil simulé sans biographie.')}</p>
    <div class="profile-card-footer"><span class="muted small">${profile.counts.followers} abonné${profile.counts.followers > 1 ? 's' : ''}</span><span class="badge ${profile.realPerson ? '' : 'badge-accent'}">${profile.realPerson ? 'Personne publique' : 'Personnage'}</span></div>
  </button>`;
}

function managedProfileCard(profile, action, label) {
  return `<div class="card profile-card">
    <div class="profile-card-top">${avatar(profile)}<div><h3>${esc(profile.name)}</h3><span class="badge">${esc(profile.category)}</span></div></div>
    <p>${esc(profile.bio || 'Profil simulé.')}</p>
    <div class="profile-card-footer"><span class="muted small">${profile.counts.followers} abonnés</span><button class="btn ${action === 'follow' ? 'btn-secondary' : 'btn-danger'} btn-small" data-action="${action}" data-id="${esc(profile.id)}">${label}</button></div>
  </div>`;
}

function renderDiscover() {
  const { suggestedProfiles, popularPosts, followingPosts, trending } = state.discover;
  $('#main-content').innerHTML = `
    <div class="page-header"><div><h1>Découvrir</h1><p>Suggestions, publications populaires, tendances et publications de vos abonnements.</p></div></div>
    <h2>Personnages suggérés</h2><div class="card-grid">${suggestedProfiles.length ? suggestedProfiles.map((profile) => managedProfileCard(profile, 'follow', 'Suivre')).join('') : '<div class="card empty-state">Aucune suggestion pour le moment.</div>'}</div>
    <h2 style="margin-top:26px">Tendances</h2><div class="category-chips">${trending.length ? trending.map((item) => `<button class="chip" data-action="trending" data-tag="${esc(item.tag)}">${esc(item.tag)} · ${item.count}</button>`).join('') : '<span class="muted">Pas encore de tendance.</span>'}</div>
    <h2>Publications populaires</h2><div class="feed-list">${popularPosts.length ? popularPosts.map(postCard).join('') : '<div class="card empty-state">Aucune publication populaire.</div>'}</div>
    <h2 style="margin-top:26px">De vos abonnements</h2><div class="feed-list">${followingPosts.length ? followingPosts.map(postCard).join('') : '<div class="card empty-state">Suivez des personnages pour voir leurs publications ici.</div>'}</div>`;
}

function renderFavorites() {
  $('#main-content').innerHTML = `<div class="page-header"><div><h1>Mes favoris</h1><p>Vos personnages préférés, sauvegardés sur le serveur.</p></div></div><div class="card-grid">${state.favorites.length ? state.favorites.map((profile) => managedProfileCard(profile, 'favorite', 'Retirer des favoris')).join('') : '<div class="card empty-state"><h3>Aucun favori</h3><p>Ajoutez des personnages depuis leur profil.</p></div>'}</div>`;
}

function renderSubscriptions() {
  $('#main-content').innerHTML = `<div class="page-header"><div><h1>Mes abonnements</h1><p>Gérez les personnages que vous suivez.</p></div></div><div class="card-grid">${state.subscriptions.length ? state.subscriptions.map((profile) => managedProfileCard(profile, 'follow', 'Ne plus suivre')).join('') : '<div class="card empty-state"><h3>Aucun abonnement</h3><p>Découvrez des personnages dans le catalogue.</p></div>'}</div>`;
}

function renderCatalogue() {
  const categories = ['Tous', ...new Set(state.catalogue.map((profile) => profile.category))];
  $('#main-content').innerHTML = `
    <div class="page-header">
      <div><h1>Catalogue des personnages</h1><p>Personnalités publiques et personnages de films, séries, mangas, animés et jeux vidéo — tous en simulation.</p></div>
      <button class="btn btn-secondary" data-action="manual-profile">+ Créer un profil manuel</button>
    </div>
    <div class="card search-panel">
      <div class="search-panel-row">
        <input id="catalogue-search-input" type="search" value="${esc(state.catalogueQuery)}" placeholder="Ex. Nefertari Vivi, Elizabeth Olsen, Aloy…">
        <button class="btn btn-primary" data-action="internet-search">Rechercher sur Internet</button>
        <button class="btn btn-secondary" data-action="local-catalogue">Filtrer le catalogue</button>
      </div>
      <p class="muted small">La recherche interroge Wikipédia, Wikidata, DuckDuckGo et, si vous les configurez, Brave Search ou Google. Les variantes de noms sont essayées automatiquement.</p>
    </div>
    <div id="search-results" class="search-results"></div>
    <div class="category-chips">${categories.map((category) => `<button class="chip ${state.category === category ? 'active' : ''}" data-action="category" data-category="${esc(category)}">${esc(category)}</button>`).join('')}</div>
    <div class="card-grid">${state.catalogue.length ? state.catalogue.map(profileCard).join('') : '<div class="card empty-state"><h3>Aucun profil trouvé</h3><p>Modifiez la recherche ou créez un profil manuellement.</p></div>'}</div>`;
  renderSearchResults();
}

function renderSearchResults() {
  const container = $('#search-results');
  if (!container) return;
  if (!state.searchPerformed) {
    container.innerHTML = '';
    return;
  }
  const warnings = state.searchWarnings.length ? `<div class="card card-padded muted small">${state.searchWarnings.map(esc).join('<br>')}</div>` : '';
  const variants = state.searchVariants.length ? `<p class="muted small">Variantes essayées : ${state.searchVariants.map(esc).join(' · ')}</p>` : '';
  const results = state.searchResults.length ? state.searchResults.map((result, index) => `
    <article class="card search-result">
      ${avatar({ name: result.name, photoUrl: result.photoUrl })}
      <div class="search-result-info">
        <h3>${esc(result.name)}</h3>
        ${result.work ? `<p class="muted small">Œuvre : ${esc(result.work)}</p>` : ''}
        ${(result.alternativeNames || []).length ? `<p class="muted small">Noms alternatifs : ${esc(result.alternativeNames.join(', '))}</p>` : ''}
        <p>${esc(result.bio || 'Aucune biographie disponible.')}</p>
        <div class="search-meta"><span class="badge">${esc(result.category)}</span><span class="badge badge-accent">Simulation</span>${result.sources.map((source) => `<span class="badge">${esc(source)}</span>`).join('')}</div>
      </div>
      <button class="btn btn-primary btn-small" data-action="import-result" data-index="${index}">Importer</button>
    </article>`).join('') : `<div class="card empty-state"><h3>Aucun résultat plausible</h3><p>Les bateaux, villes, pays et autres entités non humaines sont exclus. Vous pouvez créer ce profil manuellement.</p><button class="btn btn-secondary" data-action="manual-profile">Créer manuellement</button></div>`;
  container.innerHTML = `${warnings}${variants}${results}`;
}

async function performInternetSearch(query) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return toast('Saisissez un nom à rechercher.', 'error');
  state.searchPerformed = true;
  state.searchResults = [];
  state.searchWarnings = [];
  const container = $('#search-results');
  if (container) container.innerHTML = '<div class="card empty-state">Recherche mult sources en cours…</div>';
  try {
    const data = await api(`/api/search/characters?q=${encodeURIComponent(cleanQuery)}`);
    state.searchResults = data.results;
    state.searchWarnings = data.warnings || [];
    state.searchVariants = data.variants || [];
    renderSearchResults();
  } catch (error) {
    state.searchWarnings = [error.message];
    renderSearchResults();
    throw error;
  }
}

function showModal(content) {
  $('#modal-content').innerHTML = content;
  $('#modal').classList.remove('hidden');
}

function hideModal() {
  $('#modal').classList.add('hidden');
  $('#modal-content').innerHTML = '';
  state.modalProfileId = null;
}

function openManualProfile() {
  showModal(`<h2>Créer un profil manuellement</h2><p class="muted">Le profil sera toujours marqué comme simulation. Les relations amoureuses restent non explicites et réservées aux personnages fictifs adultes consentants.</p>
    <form class="modal-form" data-form="manual-profile">
      <div class="form-grid"><label class="form-field">Nom complet<input name="name" required maxlength="160"></label><label class="form-field">Surnom<input name="nickname" maxlength="80"></label></div>
      <div class="form-grid">
        <label class="form-field">Catégorie<select name="category"><option>Actrice</option><option>Acteur</option><option>Chanteuse</option><option>Chanteur</option><option>Influenceuse</option><option>Personnalité publique</option><option>Personnage historique</option><option>Film</option><option>Série</option><option>Dessin animé</option><option>Manga</option><option>Anime</option><option>Jeu vidéo</option><option>Personnage</option></select></label>
        <label class="form-field">Œuvre d’origine<input name="work" maxlength="300" placeholder="One Piece, Final Fantasy…"></label>
      </div>
      <label class="form-field">Lieu<input name="location" maxlength="120"></label>
      <label class="checkbox-field"><input type="checkbox" name="realPerson"> Il s’agit d’une personne publique réelle</label>
      <label class="checkbox-field"><input type="checkbox" name="adult"> Le personnage est adulte (18 ans ou plus)</label>
      <label class="checkbox-field"><input type="checkbox" name="allowRomance"> Autoriser une relation amoureuse non explicite pour ce personnage fictif adulte</label>
      <label class="form-field">Description<textarea name="bio" maxlength="1000"></textarea></label>
      <label class="form-field">Personnalité<textarea name="personality" maxlength="1000"></textarea></label>
      <label class="form-field">Style de communication<input name="communicationStyle" maxlength="500" placeholder="Naturelle, précise, joyeuse…"></label>
      <label class="form-field">Histoire<textarea name="history" maxlength="1500"></textarea></label>
      <label class="form-field">Centres d’intérêt<input name="interests" placeholder="Aventure, amitié, musique"></label>
      <label class="form-field">Galerie — une URL par ligne<textarea name="gallery" placeholder="https://…"></textarea></label>
      <label class="form-field">Photo — URL<input type="text" inputmode="url" name="photoUrl" data-image-target="manual-photo-url" placeholder="https://…"></label>
      <label class="btn btn-secondary btn-small file-label">Ou choisir une photo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-file-image data-image-target="manual-photo-url"></label>
      <label class="form-field">Source publique (facultatif)<input type="url" name="sourceUrl" placeholder="https://…"></label>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Créer le profil</button><button class="btn btn-ghost" type="button" data-action="close-modal">Annuler</button></div>
    </form>`);
}

async function openProfile(profileId) {
  const data = await api(`/api/profiles/${encodeURIComponent(profileId)}`);
  const profile = data.profile;
  state.modalProfileId = profile.id;
  const relationship = data.relationship;
  const isSelf = profile.id === state.user.profile.id;
  showModal(`
    <div class="profile-hero card">
      ${profile.coverUrl ? `<img class="profile-cover" src="${esc(safeUrl(profile.coverUrl))}" alt="Couverture du profil">` : '<div class="profile-cover"></div>'}
      <div class="profile-hero-content">
        ${avatar(profile, 'avatar-large')}
        <h2>${esc(profile.name)}${profile.nickname ? ` « ${esc(profile.nickname)} »` : ''}</h2>${profile.work ? `<p class="muted small">Œuvre d’origine : ${esc(profile.work)}</p>` : ''}
        <div class="tag-list"><span class="badge">${esc(profile.category)}</span>${profile.simulation ? '<span class="badge badge-accent">Simulation</span>' : '<span class="badge badge-success">Profil utilisateur</span>'}<span class="badge">${profile.realPerson ? 'Personne publique' : 'Personnage'}</span></div>
        <p>${esc(profile.bio || 'Aucune biographie.')}</p>
        ${profile.personality ? `<p><strong>Personnalité :</strong> ${esc(profile.personality)}</p>` : ''}
        ${profile.communicationStyle ? `<p class="muted small">Style : ${esc(profile.communicationStyle)}</p>` : ''}
        ${profile.history ? `<p class="muted small">Histoire : ${esc(profile.history)}</p>` : ''}
        ${profile.location ? `<p>📍 ${esc(profile.location)}</p>` : ''}
        <div class="tag-list">${profile.interests.map((interest) => `<span class="badge">${esc(interest)}</span>`).join('')}</div>
        ${profile.gallery.length ? `<div class="gallery-grid">${profile.gallery.map((image) => `<img src="${esc(safeUrl(image))}" alt="Galerie de ${esc(profile.name)}" loading="lazy">`).join('')}</div>` : ''}
        <p class="muted small">${profile.counts.followers} abonnés · ${profile.counts.following} abonnements · ${profile.counts.posts} publications · ${profile.counts.likes} likes</p>
        ${profile.sourceUrls.length ? `<p class="small">Sources : ${profile.sourceUrls.map((url) => `<a href="${esc(safeUrl(url))}" target="_blank" rel="noreferrer"> consultation </a>`).join(' · ')}</p>` : ''}
        ${!isSelf ? `<div class="form-actions"><button class="btn ${data.isFollowing ? 'btn-secondary' : 'btn-primary'}" data-action="follow" data-id="${esc(profile.id)}">${data.isFollowing ? 'Ne plus suivre' : 'Suivre'}</button><button class="btn btn-secondary" data-action="favorite" data-id="${esc(profile.id)}">${data.isFavorite ? '♥ Retirer des favoris' : '♡ Ajouter aux favoris'}</button><button class="btn btn-secondary" data-action="message-profile" data-id="${esc(profile.id)}">💬 Message</button><button class="btn btn-primary" data-action="start-meeting" data-id="${esc(profile.id)}">Commencer une rencontre</button></div>` : ''}
      </div>
    </div>
    <div class="profile-detail-grid">
      <section class="card detail-section"><h3>Publications</h3>${data.posts.length ? data.posts.map((post) => `<article class="relationship-card"><p>${esc(post.body)}</p>${post.imageUrl ? `<img class="post-image" src="${esc(safeUrl(post.imageUrl))}" alt="" loading="lazy">` : ''}<small class="muted">${formatDate(post.createdAt)} · ${post.comments.length} commentaires</small></article>`).join('') : '<p class="muted">Aucune publication pour le moment.</p>'}</section>
      <section class="card detail-section"><h3>Relation</h3>${relationship ? `<div class="relationship-card"><strong>${esc(relationship.otherProfile?.name || '')} · ${esc(relationship.status)}</strong><span class="muted small">Affection ${relationship.affection}/100</span><div class="meter"><span style="width:${relationship.affection}%"></span></div><span class="muted small">Confiance ${relationship.confidence || 0}/100 · Attachement ${relationship.attachement || 0}/100 · Jalousie ${relationship.jalousie || 0}/100</span><div class="meter"><span style="width:${relationship.confidence || 0}%"></span></div><span class="muted small">Rivalité ${relationship.rivalry}/100</span><div class="meter rivalry"><span style="width:${relationship.rivalry}%"></span></div><small class="muted">${relationship.history.slice(-3).map((item) => esc(item.reason)).join('<br>')}</small></div>` : '<p class="muted">Interagissez pour faire évoluer cette relation.</p>'}<h3>Abonnements</h3><p class="muted">${data.isFollowing ? 'Vous suivez ce profil.' : 'Vous ne suivez pas encore ce profil.'}</p></section>
    </div>`);
}

async function loadConversations() {
  const data = await api('/api/conversations');
  state.conversations = data.conversations;
}

function renderMessages() {
  if (state.conversations.length && !state.conversations.some((conversation) => conversation.id === state.activeConversationId)) {
    state.activeConversationId = state.conversations[0].id;
  }
  const active = state.conversations.find((conversation) => conversation.id === state.activeConversationId);
  $('#main-content').innerHTML = `
    <div class="page-header"><div><h1>Messages privés</h1><p>Conversations persistantes avec mémoire du contexte.</p></div><button class="btn btn-secondary" data-action="run-simulation">✨ Simuler un message</button></div>
    <div class="card conversation-layout">
      <div class="conversation-list">${state.conversations.length ? state.conversations.map((conversation) => `<button class="conversation-item ${active?.id === conversation.id ? 'active' : ''}" data-action="open-conversation" data-id="${esc(conversation.id)}">${avatar(conversation.participant)}<span class="conversation-item-info"><strong>${esc(conversation.participant?.name || 'Profil')}</strong><small>${esc(conversation.lastMessage?.body || 'Nouvelle conversation')}</small></span></button>`).join('') : '<div class="empty-state">Aucune conversation.</div>'}</div>
      <section class="chat-panel">${active ? `
        <div class="chat-header">${avatar(active.participant)}<div><strong>${esc(active.participant?.name || 'Profil')}</strong><div class="tag-list"><span class="badge badge-accent">Simulation</span>${active.context?.lastTopic ? `<span class="badge">Contexte : ${esc(active.context.lastTopic)}</span>` : ''}${active.context?.aiMode ? `<span class="badge ${active.context.aiMode === 'ia' ? 'badge-success' : ''}">${active.context.aiMode === 'ia' ? 'IA configurable' : 'Mode local de secours'}</span>` : ''}</div></div></div>
        <div class="chat-messages" id="chat-messages">${active.messages.length ? active.messages.map((message) => `<div class="message-row ${message.senderProfileId === state.user.profile.id ? 'mine' : ''}"><div class="message-bubble">${esc(message.body)}</div>${message.choices?.length ? `<div class="dialogue-choices">${message.choices.map((choice) => `<button class="btn btn-secondary btn-small" data-action="conversation-choice" data-conversation-id="${esc(active.id)}" data-choice-id="${esc(choice.id)}">${esc(choice.label)}</button>`).join('')}</div>` : ''}<span class="message-time">${esc(message.sender?.name || '')} · ${timeAgo(message.createdAt)}</span></div>`).join('') : '<p class="muted">Commencez la conversation.</p>'}</div>
        <div class="context-note">La mémoire conserve les derniers sujets sur le serveur. ${active.context?.aiMode === 'ia' ? 'Réponses via l’IA configurée.' : 'Mode local de secours, sans clé API.'}</div>
        <form class="chat-composer" data-form="send-message" data-conversation-id="${esc(active.id)}"><input name="body" required maxlength="2000" placeholder="Écrivez votre message…" aria-label="Message"><button class="btn btn-primary" type="submit">Envoyer</button></form>` : '<div class="empty-state"><h3>Choisissez une conversation</h3><p>Ou découvrez un personnage dans le catalogue.</p><button class="btn btn-primary" data-action="view" data-view="catalogue">Ouvrir le catalogue</button></div>'}</section>
    </div>`;
  const messages = $('#chat-messages');
  if (messages) messages.scrollTop = messages.scrollHeight;
}

async function loadWorld() {
  state.world = await api('/api/world');
}

function renderWorld() {
  const { places, events } = state.world;
  $('#main-content').innerHTML = `
    <div class="page-header"><div><h1>Votre monde social</h1><p>Lieux, événements et rencontres simulées.</p></div><div class="form-actions"><button class="btn btn-secondary" data-action="new-event">+ Créer un événement</button><button class="btn btn-primary" data-action="run-simulation">✨ Faire vivre le monde</button></div></div>
    <h2>Lieux</h2><div class="world-grid">${places.map((place) => `<article class="card place-card">${place.imageUrl ? `<img src="${esc(safeUrl(place.imageUrl))}" alt="${esc(place.name)}" loading="lazy">` : ''}<div class="place-card-content"><h3>${esc(place.name)}</h3><p>${esc(place.description)}</p></div></article>`).join('')}</div>
    <h2 style="margin-top:28px">Événements à venir</h2><div class="feed-list">${events.length ? events.map((event) => `<article class="card event-card"><div class="event-meta"><span class="badge badge-accent">${esc(event.place?.name || 'Lieu à définir')}</span><span class="badge">${formatDate(event.date)}</span></div><h3>${esc(event.title)}</h3><p>${esc(event.description)}</p><p class="small">Créé par ${esc(event.creator?.name || 'un membre')} · ${event.attendees.length} participant${event.attendees.length > 1 ? 's' : ''}</p><div class="attendee-list">${event.attendees.slice(0, 8).map((attendee) => avatar(attendee, 'avatar-small')).join('')}</div><div class="form-actions">${event.attendees.filter((attendee) => attendee.id !== state.user.profile.id).slice(0, 4).map((attendee) => `<button class="btn btn-secondary btn-small" data-action="meet-profile" data-event-id="${esc(event.id)}" data-profile-id="${esc(attendee.id)}">Rencontrer ${esc(attendee.name)}</button>`).join('')}</div><button class="btn ${event.isAttending ? 'btn-secondary' : 'btn-primary'} btn-small" data-action="attendance" data-id="${esc(event.id)}">${event.isAttending ? 'Ne plus participer' : 'Je participe'}</button></article>`).join('') : '<div class="card empty-state">Aucun événement pour le moment.</div>'}</div>`;
}

async function loadNotifications() {
  const data = await api('/api/notifications');
  state.notifications = data.notifications;
  state.unreadCount = data.unreadCount;
  updateNotificationBadge();
}

function renderNotifications() {
  const icons = { message: '💬', abonnement: '🤝', commentaire: '💬', reaction: '❤️', evenement: '📅', publication: '📣', bienvenue: '✨' };
  $('#main-content').innerHTML = `
    <div class="page-header"><div><h1>Notifications</h1><p>${state.unreadCount} notification${state.unreadCount > 1 ? 's' : ''} non lue${state.unreadCount > 1 ? 's' : ''}.</p></div><button class="btn btn-secondary" data-action="read-all">Tout marquer comme lu</button></div>
    <div class="notification-list">${state.notifications.length ? state.notifications.map((notification) => `<button class="notification-item ${notification.read ? '' : 'unread'}" data-action="notification-open" data-id="${esc(notification.id)}" data-link="${esc(notification.link)}"><span class="notification-icon">${icons[notification.type] || '🔔'}</span><span><p>${esc(notification.body)}</p><small>${timeAgo(notification.createdAt)}</small></span></button>`).join('') : '<div class="card empty-state"><h3>Aucune notification</h3><p>Les interactions apparaîtront ici.</p></div>'}</div>`;
}

function renderProfile() {
  const user = state.user;
  const profile = user.profile;
  $('#main-content').innerHTML = `
    <div class="card profile-hero">${profile.coverUrl ? `<img class="profile-cover" src="${esc(safeUrl(profile.coverUrl))}" alt="Couverture">` : '<div class="profile-cover"></div>'}<div class="profile-hero-content">${avatar(profile, 'avatar-large')}<h1>${esc(profile.name)}${profile.nickname ? ` « ${esc(profile.nickname)} »` : ''}</h1><p class="muted">@${esc(user.username)} · ${esc(profile.location || 'Lieu non renseigné')}</p><p>${esc(profile.bio || 'Personnalisez votre profil.')}</p><div class="tag-list">${profile.interests.map((interest) => `<span class="badge">${esc(interest)}</span>`).join('')}${profile.adult ? '<span class="badge badge-success">Adulte confirmé</span>' : ''}</div>${profile.gallery.length ? `<div class="gallery-grid">${profile.gallery.map((image) => `<img src="${esc(safeUrl(image))}" alt="Galerie utilisateur" loading="lazy">`).join('')}</div>` : ''}<p class="muted small">${profile.counts.followers} abonnés · ${profile.counts.following} abonnements · ${profile.counts.posts} publications · ${profile.counts.likes} likes</p></div></div>
    <div class="profile-detail-grid">
      <section class="card detail-section"><h2>Personnaliser mon profil</h2><form class="modal-form" data-form="edit-profile">
        <div class="form-grid"><label class="form-field">Nom<input name="name" required maxlength="60" value="${esc(profile.name)}"></label><label class="form-field">Surnom<input name="nickname" maxlength="80" value="${esc(profile.nickname)}"></label></div>
        <label class="form-field">Lieu<input name="location" maxlength="120" value="${esc(profile.location)}"></label>
        <label class="form-field">Biographie<textarea name="bio" maxlength="1000">${esc(profile.bio)}</textarea></label>
        <label class="form-field">Personnalité<textarea name="personality" maxlength="1000">${esc(profile.personality)}</textarea></label>
        <label class="form-field">Style de communication<input name="communicationStyle" maxlength="500" value="${esc(profile.communicationStyle)}"></label>
        <label class="form-field">Histoire<textarea name="history" maxlength="1500">${esc(profile.history)}</textarea></label>
        <label class="form-field">Centres d’intérêt<input name="interests" value="${esc(profile.interests.join(', '))}" placeholder="Musique, cinéma, voyages"></label>
        <label class="form-field">Galerie — une URL par ligne<textarea name="gallery">${esc(profile.gallery.join('\n'))}</textarea></label>
        <label class="checkbox-field"><input type="checkbox" name="adult" ${profile.adult ? 'checked' : ''}> Je confirme avoir 18 ans ou plus</label>
        <label class="form-field">Photo — URL<input type="text" inputmode="url" name="photoUrl" data-image-target="profile-photo-url" value="${esc(profile.photoUrl)}"></label>
        <label class="btn btn-secondary btn-small file-label">Changer la photo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-file-image data-image-target="profile-photo-url"></label>
        <label class="form-field">Couverture — URL<input type="text" inputmode="url" name="coverUrl" data-image-target="profile-cover-url" value="${esc(profile.coverUrl)}"></label>
        <label class="btn btn-secondary btn-small file-label">Changer la couverture<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-file-image data-image-target="profile-cover-url"></label>
        <button class="btn btn-primary" type="submit">Enregistrer mon profil</button>
      </form></section>
      <section class="card detail-section"><h2>Mes relations</h2>${state.relationships.length ? state.relationships.map((relationship) => `<button class="relationship-card" data-action="open-profile" data-id="${esc(relationship.otherProfile?.id || '')}" style="width:100%;text-align:left;color:inherit;border:1px solid var(--border)"><strong>${esc(relationship.otherProfile?.name || 'Profil')} · ${esc(relationship.status)}</strong><span class="muted small">Affection ${relationship.affection}/100 · Confiance ${relationship.confidence || 0}/100</span><div class="meter"><span style="width:${relationship.affection}%"></span></div><span class="muted small">Attachement ${relationship.attachement || 0}/100 · Jalousie ${relationship.jalousie || 0}/100 · Rivalité ${relationship.rivalry}/100</span><div class="meter rivalry"><span style="width:${relationship.rivalry}%"></span></div></button>`).join('') : '<p class="muted">Vos relations apparaîtront après vos interactions.</p>'}</section>
    </div>
    <section class="card detail-section" style="margin-top:18px"><h2>Historique d’activité</h2><div class="activity-list">${state.activity.length ? state.activity.map((item) => `<div class="activity-item"><span><span class="badge">${esc(item.type)}</span> ${esc(item.body)}</span><small class="muted">${timeAgo(item.createdAt)}</small></div>`).join('') : '<p class="muted">Votre activité apparaîtra ici.</p>'}</div></section>`;
}

function renderSettings() {
  const settings = state.settings || { apiKeys: {}, simulation: { autoPost: true, intervalMinutes: 60 } };
  $('#main-content').innerHTML = `
    <div class="page-header"><div><h1>Réglages</h1><p>Configuration simple des recherches et de la simulation.</p></div><button class="btn btn-secondary" data-action="run-simulation">✨ Lancer une interaction</button></div>
    <div class="profile-detail-grid">
      <section class="card detail-section"><h2>Clés API de recherche</h2><p class="muted small">Les clés restent sur le serveur. Elles ne sont jamais renvoyées au navigateur après enregistrement.</p><form class="modal-form" data-form="settings">
        <label class="form-field">Clé Brave Search<input type="password" name="braveSearchApiKey" autocomplete="off" placeholder="${settings.apiKeys.braveSearchApiKey ? 'Clé enregistrée — laissez vide pour conserver' : 'Facultatif'}"></label>
        <label class="form-field">Clé Google Custom Search<input type="password" name="googleSearchApiKey" autocomplete="off" placeholder="${settings.apiKeys.googleSearchApiKey ? 'Clé enregistrée — laissez vide pour conserver' : 'Facultatif'}"></label>
        <label class="form-field">Identifiant Google CX<input type="text" name="googleSearchCx" autocomplete="off" placeholder="${settings.apiKeys.googleSearchCx ? 'Identifiant enregistré — laissez vide pour conserver' : 'Facultatif'}"></label>
        <label class="form-field">Clé TMDB<input type="password" name="tmdbApiKey" autocomplete="off" placeholder="${settings.apiKeys.tmdbApiKey ? 'Clé enregistrée — laissez vide pour conserver' : 'Facultatif'}"></label>
        <h3>IA conversationnelle</h3>
        <label class="form-field">Clé API Mistral<input type="password" name="aiApiKey" autocomplete="off" placeholder="${settings.apiKeys.aiApiKey ? 'Clé enregistrée — laissez vide pour conserver' : 'Laissez vide pour le mode local de secours'}"></label>
        <label class="form-field">URL de l’API IA<input type="url" name="aiBaseUrl" value="${esc(settings.apiKeys.aiBaseUrl || 'https://api.mistral.ai/v1')}"></label>
        <h3>Simulation automatique</h3>
        <label class="checkbox-field"><input type="checkbox" name="autoPost" ${settings.simulation.autoPost ? 'checked' : ''}> Les personnages publient et interagissent automatiquement</label>
        <label class="form-field">Intervalle en minutes<input type="number" name="intervalMinutes" min="1" max="10080" value="${settings.simulation.intervalMinutes}"></label>
        <button class="btn btn-primary" type="submit">Enregistrer les réglages</button>
      </form></section>
      <section class="card detail-section"><h2>Sauvegarde locale</h2><p class="muted">Les données sont enregistrées automatiquement dans <code>data/database.json</code> sur le serveur. Ce fichier est ignoré par Git pour protéger vos informations.</p><p class="muted small">Pour changer de machine, copiez ce fichier. Les clés API et les sessions ne doivent pas être partagées.</p><h3>Sources de recherche</h3><p class="muted small">Wikipédia, Wikidata, DuckDuckGo, AniList et Jikan sont essayés automatiquement. TMDB, Brave Search et Google Custom Search s’activent avec leurs clés. Sans clé IA, les conversations utilisent le mode local de secours.</p></section>
    </div>`;
}

function openEventModal() {
  const defaultDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  showModal(`<h2>Créer un événement</h2><form class="modal-form" data-form="create-event">
    <label class="form-field">Titre<input name="title" required maxlength="160" placeholder="Rencontre cinéma"></label>
    <label class="form-field">Description<textarea name="description" maxlength="1000" placeholder="De quoi parlerez-vous ?"></textarea></label>
    <div class="form-grid"><label class="form-field">Lieu<select name="placeId" required>${state.world.places.map((place) => `<option value="${esc(place.id)}">${esc(place.name)}</option>`).join('')}</select></label><label class="form-field">Date et heure<input type="datetime-local" name="date" required value="${defaultDate}"></label></div>
    <div class="form-actions"><button class="btn btn-primary" type="submit">Créer l’événement</button><button class="btn btn-ghost" type="button" data-action="close-modal">Annuler</button></div>
  </form>`);
}

async function performGlobalSearch() {
  const query = $('#global-search-input').value;
  if (!query.trim()) return toast('Saisissez un nom à rechercher.', 'error');
  await setView('catalogue');
  await performInternetSearch(query);
}

async function handleClick(event) {
  if (event.target.id === 'modal') return hideModal();
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'close-modal') return hideModal();
  if (action === 'auth-tab') {
    $$('.auth-tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === button.dataset.tab));
    $('#login-form').classList.toggle('hidden', button.dataset.tab !== 'login');
    $('#register-form').classList.toggle('hidden', button.dataset.tab !== 'register');
    return;
  }
  button.disabled = true;
  try {
    if (action === 'view') await setView(button.dataset.view);
    else if (action === 'global-search') await performGlobalSearch();
    else if (action === 'demo-login') {
      const data = await api('/api/auth/demo', { method: 'POST' });
      await enterApp(data.user);
    } else if (action === 'logout') {
      await api('/api/auth/logout', { method: 'POST' });
      showAuth();
    } else if (action === 'run-simulation') {
      const data = await api('/api/simulation/run', { method: 'POST' });
      toast(data.message);
      await renderRoute(state.view);
      await loadNotifications();
    } else if (action === 'react') {
      const data = await api(`/api/posts/${encodeURIComponent(button.dataset.postId)}/reaction`, { method: 'PUT', body: { type: button.dataset.type } });
      updatePostEverywhere(data.post);
      refreshPostsView();
    } else if (action === 'toggle-comments') {
      button.disabled = false;
      const comments = document.getElementById(`comments-${button.dataset.id}`);
      comments.classList.toggle('hidden');
      if (!comments.classList.contains('hidden')) comments.querySelector('input')?.focus();
    } else if (action === 'edit-post') {
      openEditPost(button.dataset.id);
    } else if (action === 'reply-comment') {
      const body = window.prompt('Votre réponse à ce commentaire…');
      if (body?.trim()) {
        const result = await api(`/api/posts/${encodeURIComponent(button.dataset.postId)}/comments`, { method: 'POST', body: { body: body.trim(), parentCommentId: button.dataset.commentId } });
        updatePostEverywhere(result.post);
        refreshPostsView();
      }
    } else if (action === 'delete-post') {
      if (!window.confirm('Supprimer cette publication ?')) return;
      await api(`/api/posts/${encodeURIComponent(button.dataset.id)}`, { method: 'DELETE' });
      state.feed = state.feed.filter((post) => post.id !== button.dataset.id);
      renderFeed();
      toast('Publication supprimée.');
    } else if (action === 'open-profile') await openProfile(button.dataset.id);
    else if (action === 'follow') {
      const data = await api(`/api/profiles/${encodeURIComponent(button.dataset.id)}/follow`, { method: 'POST' });
      toast(data.following ? 'Abonnement créé.' : 'Abonnement retiré.');
      if (state.view === 'subscriptions') {
        state.subscriptions = (await api('/api/subscriptions')).profiles;
        renderSubscriptions();
      } else if (state.view === 'discover') {
        state.discover = await api('/api/discover');
        renderDiscover();
      } else await openProfile(button.dataset.id);
    } else if (action === 'favorite') {
      const data = await api(`/api/profiles/${encodeURIComponent(button.dataset.id)}/favorite`, { method: 'POST' });
      toast(data.favorite ? 'Ajouté aux favoris.' : 'Retiré des favoris.');
      if (state.view === 'favorites') {
        state.favorites = (await api('/api/favorites')).profiles;
        renderFavorites();
      } else await openProfile(button.dataset.id);
    } else if (action === 'start-meeting') {
      const data = await api(`/api/profiles/${encodeURIComponent(button.dataset.id)}/meet`, { method: 'POST' });
      state.activeConversationId = data.conversation.id;
      hideModal();
      await setView('messages');
    } else if (action === 'meet-profile') {
      const data = await api(`/api/events/${encodeURIComponent(button.dataset.eventId)}/meet`, { method: 'POST', body: { profileId: button.dataset.profileId } });
      state.activeConversationId = data.conversation.id;
      await setView('messages');
    } else if (action === 'conversation-choice') {
      const data = await api(`/api/conversations/${encodeURIComponent(button.dataset.conversationId)}/messages`, { method: 'POST', body: { choiceId: button.dataset.choiceId } });
      state.activeConversationId = data.conversation.id;
      if (data.warning) toast(data.warning, 'error');
      await loadConversations();
      renderMessages();
    } else if (action === 'trending') {
      state.catalogueQuery = button.dataset.tag.replace(/^#/, '');
      state.category = 'Tous';
      await setView('catalogue');
    } else if (action === 'message-profile') {
      const data = await api('/api/conversations', { method: 'POST', body: { profileId: button.dataset.id } });
      state.activeConversationId = data.conversation.id;
      hideModal();
      await setView('messages');
    } else if (action === 'manual-profile') openManualProfile();
    else if (action === 'internet-search') await performInternetSearch($('#catalogue-search-input').value);
    else if (action === 'local-catalogue') {
      state.catalogueQuery = $('#catalogue-search-input').value.trim();
      state.searchPerformed = false;
      state.searchResults = [];
      await loadCatalogue();
    } else if (action === 'category') {
      state.category = button.dataset.category;
      await loadCatalogue();
    } else if (action === 'import-result') {
      const result = state.searchResults[Number(button.dataset.index)];
      const data = await api('/api/profiles/import', { method: 'POST', body: result });
      toast(data.duplicate ? 'Ce profil existait déjà.' : 'Profil importé dans le catalogue.');
      await loadCatalogue();
      await openProfile(data.profile.id);
    } else if (action === 'open-conversation') {
      state.activeConversationId = button.dataset.id;
      renderMessages();
    } else if (action === 'new-event') openEventModal();
    else if (action === 'attendance') {
      await api(`/api/events/${encodeURIComponent(button.dataset.id)}/toggle-attendance`, { method: 'POST' });
      await loadWorld();
      renderWorld();
    } else if (action === 'notification-open') {
      await api(`/api/notifications/${encodeURIComponent(button.dataset.id)}/read`, { method: 'PATCH' });
      await loadNotifications();
      const requestedView = button.dataset.link.replace('#', '');
      const view = requestedView === 'fil' ? 'feed' : requestedView === 'monde' ? 'world' : requestedView;
      if (views.includes(view)) await setView(view);
      else renderNotifications();
    } else if (action === 'read-all') {
      await api('/api/notifications/read-all', { method: 'POST' });
      await loadNotifications();
      renderNotifications();
    }
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

async function handleSubmit(event) {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const type = form.dataset.form;
  const data = new FormData(form);
  const submitButton = form.querySelector('[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  try {
    if (type === 'login') {
      const result = await api('/api/auth/login', { method: 'POST', body: { identifier: data.get('identifier'), password: data.get('password') } });
      await enterApp(result.user);
    } else if (type === 'register') {
      const result = await api('/api/auth/register', { method: 'POST', body: { username: data.get('username'), email: data.get('email'), displayName: data.get('displayName'), password: data.get('password') } });
      await enterApp(result.user);
    } else if (type === 'create-post') {
      await api('/api/posts', { method: 'POST', body: { body: data.get('body'), imageUrl: data.get('imageUrl') } });
      form.reset();
      toast('Publication créée.');
      await loadView('feed');
    } else if (type === 'edit-post') {
      const result = await api(`/api/posts/${encodeURIComponent(form.dataset.postId)}`, { method: 'PATCH', body: { body: data.get('body'), imageUrl: data.get('imageUrl') } });
      updatePostEverywhere(result.post);
      hideModal();
      refreshPostsView();
      toast('Publication modifiée.');
    } else if (type === 'comment') {
      const result = await api(`/api/posts/${encodeURIComponent(form.dataset.postId)}/comments`, { method: 'POST', body: { body: data.get('body') } });
      updatePostEverywhere(result.post);
      refreshPostsView();
    } else if (type === 'send-message') {
      const result = await api(`/api/conversations/${encodeURIComponent(form.dataset.conversationId)}/messages`, { method: 'POST', body: { body: data.get('body') } });
      if (result.warning) toast(result.warning, 'error');
      state.activeConversationId = result.conversation.id;
      await loadConversations();
      renderMessages();
    } else if (type === 'manual-profile') {
      const result = await api('/api/profiles', {
        method: 'POST',
        body: {
          name: data.get('name'),
          nickname: data.get('nickname'),
          category: data.get('category'),
          work: data.get('work'),
          realPerson: data.get('realPerson') === 'on',
          adult: data.get('adult') === 'on',
          allowRomance: data.get('allowRomance') === 'on',
          bio: data.get('bio'),
          personality: data.get('personality'),
          communicationStyle: data.get('communicationStyle'),
          history: data.get('history'),
          location: data.get('location'),
          interests: String(data.get('interests') || '').split(',').map((item) => item.trim()).filter(Boolean),
          gallery: data.get('gallery'),
          photoUrl: data.get('photoUrl'),
          sourceUrl: data.get('sourceUrl'),
        },
      });
      hideModal();
      toast('Profil créé manuellement.');
      await loadCatalogue();
      await openProfile(result.profile.id);
    } else if (type === 'edit-profile') {
      const result = await api('/api/me/profile', {
        method: 'PATCH',
        body: {
          name: data.get('name'),
          nickname: data.get('nickname'),
          bio: data.get('bio'),
          personality: data.get('personality'),
          communicationStyle: data.get('communicationStyle'),
          history: data.get('history'),
          location: data.get('location'),
          interests: String(data.get('interests') || '').split(',').map((item) => item.trim()).filter(Boolean),
          gallery: data.get('gallery'),
          adult: data.get('adult') === 'on',
          photoUrl: data.get('photoUrl'),
          coverUrl: data.get('coverUrl'),
        },
      });
      state.user = result.user;
      updateSidebarUser();
      renderProfile();
      toast('Profil enregistré.');
    } else if (type === 'create-event') {
      await api('/api/events', { method: 'POST', body: { title: data.get('title'), description: data.get('description'), placeId: data.get('placeId'), date: data.get('date') } });
      hideModal();
      toast('Événement créé.');
      await loadWorld();
      renderWorld();
    } else if (type === 'settings') {
      const result = await api('/api/settings', {
        method: 'PATCH',
        body: {
          apiKeys: {
            braveSearchApiKey: data.get('braveSearchApiKey'),
            googleSearchApiKey: data.get('googleSearchApiKey'),
            googleSearchCx: data.get('googleSearchCx'),
            tmdbApiKey: data.get('tmdbApiKey'),
            aiApiKey: data.get('aiApiKey'),
            aiBaseUrl: data.get('aiBaseUrl'),
          },
          simulation: { autoPost: data.get('autoPost') === 'on', intervalMinutes: data.get('intervalMinutes') },
        },
      });
      state.settings = result.settings;
      renderSettings();
      toast('Réglages enregistrés.');
    }
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

function handleFileChange(event) {
  const input = event.target.closest('input[data-file-image]');
  if (!input?.files?.[0]) return;
  const file = input.files[0];
  if (file.size > 4 * 1024 * 1024) return toast('Image trop lourde : 4 Mo maximum.', 'error');
  const reader = new FileReader();
  reader.onload = () => {
    const target = document.querySelector(`[data-image-target="${input.dataset.imageTarget}"]`);
    if (target) target.value = reader.result;
  };
  reader.readAsDataURL(file);
}

document.addEventListener('click', handleClick);
document.addEventListener('submit', handleSubmit);
document.addEventListener('change', handleFileChange);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideModal();
  if (event.key === 'Enter' && event.target.id === 'global-search-input') {
    event.preventDefault();
    performGlobalSearch().catch((error) => toast(error.message, 'error'));
  }
});
window.addEventListener('hashchange', () => {
  if (!state.user) return;
  const view = location.hash.replace('#', '');
  if (views.includes(view) && view !== state.view) setView(view);
});

async function init() {
  try {
    const data = await api('/api/auth/me');
    await enterApp(data.user);
  } catch {
    showAuth();
  }
}

init();
