const { hashPassword } = require('./auth');
const { now, slugify } = require('./utils');

const catalogueEntries = [
  ['Elizabeth Olsen', 'Actrice', true, 'Actrice américaine connue pour ses rôles au cinéma et au théâtre.', ['Cinéma', 'Théâtre', 'Musique'], 'Los Angeles'],
  ['Jennifer Lawrence', 'Actrice', true, 'Actrice américaine récompensée pour ses interprétations au cinéma.', ['Cinéma', 'Danse', 'Photographie'], 'New York'],
  ['Zendaya', 'Actrice', true, 'Actrice et chanteuse américaine, présente au cinéma et sur scène.', ['Cinéma', 'Mode', 'Musique'], 'Los Angeles'],
  ['Beyoncé', 'Chanteuse', true, 'Chanteuse, autrice-compositrice et productrice américaine.', ['Musique', 'Danse', 'Mode'], 'Houston'],
  ['Adele', 'Chanteuse', true, 'Chanteuse et autrice-compositrice britannique.', ['Musique', 'Piano', 'Poésie'], 'Londres'],
  ['Billie Eilish', 'Chanteuse', true, 'Chanteuse et autrice-compositrice américaine.', ['Musique', 'Mode', 'Art'], 'Los Angeles'],
  ['Dua Lipa', 'Chanteuse', true, 'Chanteuse et autrice-compositrice britannique.', ['Musique', 'Danse', 'Mode'], 'Londres'],
  ['Charli XCX', 'Chanteuse', true, 'Chanteuse et autrice-compositrice britannique.', ['Musique', 'Club', 'Mode'], 'Londres'],
  ['Addison Rae', 'Influenceuse', true, 'Influenceuse et artiste américaine présente sur les réseaux et la musique.', ['Réseaux sociaux', 'Danse', 'Musique'], 'Los Angeles'],
  ['Khloé Kardashian', 'Influenceuse', true, 'Personnalité de télé-réalité et entrepreneuse américaine.', ['Mode', 'Entrepreneuriat', 'Bien-être'], 'Los Angeles'],
  ['Kylie Jenner', 'Influenceuse', true, 'Personnalité des médias et fondatrice d’une marque de cosmétiques.', ['Mode', 'Beauté', 'Entrepreneuriat'], 'Los Angeles'],
  ['Emma Watson', 'Actrice', true, 'Actrice et militante britannique.', ['Cinéma', 'Littérature', 'Engagement'], 'Londres'],
  ['Scarlett Johansson', 'Actrice', true, 'Actrice américaine et productrice.', ['Cinéma', 'Musique', 'Production'], 'New York'],
  ['Margot Robbie', 'Actrice', true, 'Actrice et productrice australienne.', ['Cinéma', 'Production', 'Mode'], 'Sydney'],
  ['Ana de Armas', 'Actrice', true, 'Actrice cubaine connue pour ses rôles au cinéma.', ['Cinéma', 'Danse', 'Voyages'], 'La Havane'],
  ['Léa Seydoux', 'Actrice', true, 'Actrice française présente au cinéma et sur les scènes internationales.', ['Cinéma', 'Mode', 'Théâtre'], 'Paris'],
  ['Marion Cotillard', 'Actrice', true, 'Actrice française récompensée pour son travail au cinéma.', ['Cinéma', 'Musique', 'Voyages'], 'Paris'],
  ['Juliette Binoche', 'Actrice', true, 'Actrice française reconnue pour sa carrière au cinéma.', ['Cinéma', 'Art', 'Littérature'], 'Paris'],
  ['Camille Cottin', 'Actrice', true, 'Actrice française de cinéma et de télévision.', ['Cinéma', 'Humour', 'Littérature'], 'Paris'],
  ['Adèle Exarchopoulos', 'Actrice', true, 'Actrice française connue pour son rôle au cinéma.', ['Cinéma', 'Musique', 'Art'], 'Paris'],
  ['Hatsune Miku', 'Chanteuse virtuelle', false, 'Chanteuse virtuelle japonaise issue de la technologie de synthèse vocale.', ['Musique', 'Anime', 'Technologie'], 'Monde virtuel'],
  ['Nefertari Vivi', 'Anime', false, 'Héroïne de One Piece et membre de la famille royale d’Alubarna.', ['Aventure', 'Politique', 'Amitié'], 'Alubarna'],
  ['Usagi Tsukino', 'Manga', false, 'Héroïne de Sailor Moon et figure centrale de ce manga.', ['Amitié', 'Magie', 'Amour'], 'Tokyo'],
  ['Megumin', 'Manga', false, 'Personnage de KonoSuba connu pour sa magie et son franc-parler.', ['Fantasy', 'Jeux', 'Humour'], 'Fantasia'],
  ['Rem', 'Anime', false, 'Androïde de Re:Zero, connue pour sa loyauté et son attachement.', ['Science-fiction', 'Amitié', 'Cuisine'], 'Roy'],
  ['Asuna Yuki', 'Jeu vidéo', false, 'Héroïne de Sword Art Online présente dans les romans, animés et jeux.', ['Éscrime', 'Technologie', 'Amitié'], 'Aincrad'],
  ['Sakura Haruno', 'Anime', false, 'Ninja d’Hidden Leaf et personnage de Naruto.', ['Ninjutsu', 'Amitié', 'Soins'], 'Village Hidden Leaf'],
  ['Bulma', 'Jeu vidéo', false, 'Inventeuse géniale de Dragon Ball.', ['Technologie', 'Aventure', 'Inventive'], 'Capsule Corporation'],
  ['Chi', 'Manga', false, 'Petite fille au grand cœur du manga Chi’s Sweet Home.', ['Amitié', 'Nature', 'Cuisine'], 'Japon'],
  ['Ellie Williams', 'Jeu vidéo', false, 'Héroïne de The Last of Us.', ['Survie', 'Musique', 'Amitié'], 'Monde post-apocalyptique'],
  ['Aloy', 'Jeu vidéo', false, 'Chasseresse et héroïne de Horizon.', ['Aventure', 'Technologie', 'Nature'], 'Terres-interdites'],
  ['Lara Croft', 'Jeu vidéo', false, 'Archéologue et héroïne de Tomb Raider.', ['Archéologie', 'Aventure', 'Explorer'], 'Monde entier'],
  ['Jill Valentine', 'Jeu vidéo', false, 'Agent de S.T.A.R.S. de Resident Evil.', ['Survie', 'Action', 'Amitié'], 'Raccoon City'],
  ['Claire Redfield', 'Jeu vidéo', false, 'Héroïne de Resident Evil et membre des Umbrella Security Services.', ['Action', 'Aventure', 'Loyauté'], 'Raccoon City'],
  ['Yuna', 'Jeu vidéo', false, 'Héroïne de Final Fantasy X.', ['Rêves', 'Amitié', 'Courage'], 'Spira'],
  ['Tifa Lockhart', 'Jeu vidéo', false, 'Héroïne de Final Fantasy VII.', ['Arts martiaux', 'Amitié', 'Courage'], 'Midgar'],
  ['Aerith Gainsborough', 'Jeu vidéo', false, 'Fleuriste et héroïne de Final Fantasy VII.', ['Fleurs', 'Musique', 'Espoir'], 'Midgar'],
  ['Ningguang', 'Jeu vidéo', false, 'Archonte de Liyue dans Genshin Impact.', ['Richesse', 'Stratégie', 'Amitié'], 'Liyue'],
  ['Xiangling', 'Jeu vidéo', false, 'Cheffe cuisinière de Liyue dans Genshin Impact.', ['Cuisine', 'Amitié', 'Humour'], 'Liyue'],
  ['Hu Tao', 'Jeu vidéo', false, 'Directrice des funérailles de Wangsheng dans Genshin Impact.', ['Littérature', 'Mystère', 'Humour'], 'Liyue'],
  ['Yelan', 'Jeu vidéo', false, 'Personnage énigmatique de Genshin Impact.', ['Mystère', 'Stratégie', 'Loisirs'], 'Liyue'],
  ['Ahri', 'Jeu vidéo', false, 'Championne de League of Legends liée aux neuf queues.', ['Magie', 'Mystère', 'Jeux'], 'Ionie'],
  ['Jinx', 'Jeu vidéo', false, 'Championne chaotique de League of Legends.', ['Feu d’artifice', 'Chaos', 'Amitié'], 'Zaun'],
  ['Seraphine', 'Jeu vidéo', false, 'Idole et championne de League of Legends.', ['Musique', 'Scène', 'Émotion'], 'Ionie'],
  ['Neeko', 'Jeu vidéo', false, 'Championne Caméléon de League of Legends.', ['Déguisements', 'Jeux', 'Mystère'], 'Ionie'],
  ['D.Va', 'Jeu vidéo', false, 'Pilote de mecha d’Overwatch.', ['Jeux', 'Mécaniques', 'Amitié'], 'Corée'],
  ['Sombra', 'Jeu vidéo', false, 'Hackeuse d’Overwatch.', ['Hacking', 'Ombre', 'Stratégie'], 'Mexique'],
  ['Widowmaker', 'Jeu vidéo', false, 'Sniper d’Overwatch.', ['Tir', 'Stratégie', 'Mystère'], 'Serbie'],
  ['Mercy', 'Jeu vidéo', false, 'Médecin d’Overwatch.', ['Soins', 'Musique', 'Amitié'], 'Suisse'],
  ['Jett', 'Jeu vidéo', false, 'Agent de Valorant.', ['Vitesse', 'Action', 'Amitié'], 'Séoul'],
  ['Raze', 'Jeu vidéo', false, 'Agent démolisseur de Valorant.', ['Explosifs', 'Musique', 'Action'], 'Brésil'],
  ['Reyna', 'Jeu vidéo', false, 'Agent vampire de Valorant.', ['Mystère', 'Action', 'Indépendance'], 'Mexico'],
  ['Killjoy', 'Jeu vidéo', false, 'Inventeuse et agent de Valorant.', ['Technologie', 'Robots', 'Humour'], 'Allemagne'],
  ['Natasha Romanoff', 'Film', false, 'Black Widow, espionne et héroïne de Marvel.', ['Espionnage', 'Arts martiaux', 'Rédemption'], 'Monde'],
  ['Wanda Maximoff', 'Film', false, 'Sorcière Scarlet de Marvel.', ['Magie', 'Famille', 'Pouvoir'], 'Westview'],
  ['Ororo Munroe', 'Film', false, 'Storm, héroïne mutante de Marvel et des X-Men.', ['Météo', 'Leadership', 'Amitié'], 'Le monde'],
  ['Gamora', 'Film', false, 'Guerrière de Marvel et des Gardiens de la Galaxie.', ['Espace', 'Amitié', 'Courage'], 'Galaxie'],
  ['Diana Prince', 'Film', false, 'Wonder Woman, héroïne Amazone de DC.', ['Guerre', 'Justice', 'Amitié'], 'Themyscira'],
  ['Harley Quinn', 'Film', false, 'Personnage de DC connu pour son énergie et son humour.', ['Humour', 'Amitié', 'Chaos'], 'Gotham'],
  ['Selina Kyle', 'Film', false, 'Catwoman de DC.', ['Mystère', 'Style', 'Indépendance'], 'Gotham'],
  ['Kara Zor-El', 'Film', false, 'Supergirl de DC.', ['Pouvoirs', 'Amitié', 'Espoir'], 'Krypton'],
  ['Hermione Granger', 'Film', false, 'Magie et amitié au cœur de Harry Potter.', ['Magie', 'Livres', 'Amitié'], 'Poudlard'],
  ['Ginny Weasley', 'Film', false, 'Sorcière de Poudlard et membre du club de Quidditch.', ['Quidditch', 'Musique', 'Amitié'], 'Poudlard'],
  ['Luna Lovegood', 'Film', false, 'Sorcière originale et bienveillante de Poudlard.', ['Créatures', 'Livres', 'Rêves'], 'Poudlard'],
  ['Arwen', 'Film', false, 'Héroïne des Seigneurs des anneaux.', ['Nature', 'Courage', 'Amitié'], 'Rivendel'],
  ['Galadriel', 'Film', false, 'Elfe sage des Seigneurs des anneaux.', ['Magie', 'Sagesse', 'Lumière'], 'Lothlórien'],
  ['Leia Organa', 'Film', false, 'Princesse et leader rebelle de Star Wars.', ['Leadership', 'Amitié', 'Courage'], 'Galaxie'],
  ['Ahsoka Tano', 'Film', false, 'Ancienne Padawan de Star Wars.', ['Sabre laser', 'Amitié', 'Justice'], 'Galaxie'],
];

function profileId(name) {
  return `prf_${slugify(name)}`;
}

function sourceUrl(name, realPerson) {
  if (realPerson) {
    return `https://fr.wikipedia.org/wiki/${encodeURIComponent(name.replace(/ /g, '_'))}`;
  }
  return `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(name)}`;
}

const adultFictionalNames = new Set([
  'Aloy', 'Lara Croft', 'Jill Valentine', 'Claire Redfield', 'Tifa Lockhart', 'Aerith Gainsborough',
  'Ningguang', 'Xiangling', 'Hu Tao', 'Yelan', 'Ahri', 'Jinx', 'Seraphine', 'Neeko', 'D.Va',
  'Sombra', 'Widowmaker', 'Mercy', 'Jett', 'Raze', 'Reyna', 'Killjoy', 'Natasha Romanoff',
  'Wanda Maximoff', 'Ororo Munroe', 'Gamora', 'Diana Prince', 'Galadriel', 'Leia Organa', 'Ahsoka Tano',
]);

function createCatalogue() {
  const timestamp = now();
  return catalogueEntries.map(([name, category, realPerson, bio, interests, location]) => {
    const adult = realPerson || adultFictionalNames.has(name);
    return {
      id: profileId(name),
      ownerId: null,
      name,
      nickname: '',
      kind: realPerson ? 'personnalite' : 'personnage',
      category,
      realPerson,
      simulation: true,
      adult,
      allowRomance: !realPerson && adultFictionalNames.has(name),
      bio,
      personality: `Personnalité associée à l’univers de ${category}.`,
      communicationStyle: 'Naturelle, bienveillante et contextuelle.',
      history: bio,
      work: '',
      location,
      interests,
      photoUrl: '',
      coverUrl: '',
      gallery: [],
      sourceUrls: [sourceUrl(name, realPerson)],
      createdByProfileId: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });
}

function createSeedData() {
  const timestamp = now();
  const demoCredentials = hashPassword('demo1234', 'a-deux-demo-salt');
  const demoProfileId = 'prf_utilisateur_demo';
  const profiles = [
    {
      id: demoProfileId,
      ownerId: 'usr_demo',
      name: 'Camille',
      kind: 'utilisateur',
      category: 'Membre',
      realPerson: false,
      simulation: false,
      adult: true,
      allowRomance: true,
      bio: 'Bienvenue dans mon univers À Deux.',
      nickname: '',
      personality: 'Ouverte, curieuse et bienveillante.',
      communicationStyle: 'Naturelle et contextuelle.',
      history: 'Membre de démonstration d’À Deux.',
      work: '',
      location: 'Paris',
      interests: ['Musique', 'Cinéma', 'Voyages'],
      photoUrl: '',
      coverUrl: '',
      gallery: [],
      sourceUrls: [],
      createdByProfileId: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    ...createCatalogue(),
  ];
  const post = (suffix, authorProfileId, body, imageUrl, hoursAgo, comments = [], reactions = []) => ({
    id: `post_${suffix}`,
    authorProfileId,
    body,
    imageUrl,
    createdAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString(),
    comments: comments.map((comment, index) => ({
      id: `comment_${suffix}_${index + 1}`,
      authorProfileId: comment[0],
      body: comment[1],
      createdAt: new Date(Date.now() - (hoursAgo - 0.2) * 60 * 60 * 1000).toISOString(),
    })),
    reactions: reactions.map(([profileIdValue, type]) => ({ profileId: profileIdValue, type })),
  });
  const posts = [
    post(
      'elasticite',
      'prf_elizabeth_olsen',
      'Simulation — Dans cet univers, parlons cinéma, musiques et nouvelles histoires.',
      'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80',
      3,
      [['prf_nefertari_vivi', 'Quelle belle idée pour une rencontre cinéma !'], ['prf_utilisateur_demo', 'Je rejoins la discussion avec plaisir.']],
      [['prf_nefertari_vivi', 'love'], ['prf_aloy', 'like'], [demoProfileId, 'like']],
    ),
    post(
      'vivi',
      'prf_nefertari_vivi',
      'Simulation — Alubarna a besoin d’amis courageux. Qui vient explorer les îles avec moi ?',
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
      7,
      [['prf_hatsune_miku', 'Je serais partante pour une aventure musicale !']],
      [[demoProfileId, 'love'], ['prf_aloy', 'wow']],
    ),
    post(
      'miku',
      'prf_hatsune_miku',
      'Simulation — Une petite mélodie pour illuminer votre journée.',
      'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
      12,
      [],
      [['prf_elizabeth_olsen', 'like'], [demoProfileId, 'love']],
    ),
    post(
      'aloy',
      'prf_aloy',
      'Simulation — Les machines racontent des histoires si l’on prend le temps de les écouter.',
      'https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=1200&q=80',
      20,
      [['prf_nefertari_vivi', 'J’adore cette idée d’aventure.']],
      [['prf_hatsune_miku', 'wow']],
    ),
    post(
      'seydoux',
      'prf_lea_seydoux',
      'Simulation — Une soirée cinéma s’annonce déjà magnifique.',
      'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80',
      28,
      [],
      [[demoProfileId, 'like']],
    ),
    post(
      'camille',
      demoProfileId,
      'Heureuse de découvrir ce nouveau réseau social et ses personnalités simulées.',
      '',
      35,
      [['prf_elizabeth_olsen', 'Bienvenue parmi nous !']],
      [['prf_nefertari_vivi', 'like'], ['prf_hatsune_miku', 'love']],
    ),
  ];
  const follows = [
    [demoProfileId, 'prf_elizabeth_olsen'],
    [demoProfileId, 'prf_nefertari_vivi'],
    [demoProfileId, 'prf_hatsune_miku'],
    ['prf_elizabeth_olsen', demoProfileId],
    ['prf_nefertari_vivi', demoProfileId],
    ['prf_aloy', demoProfileId],
    ['prf_elizabeth_olsen', 'prf_nefertari_vivi'],
    ['prf_hatsune_miku', 'prf_elizabeth_olsen'],
  ].map(([followerProfileId, followedProfileId], index) => ({
    id: `follow_seed_${index + 1}`,
    followerProfileId,
    followedProfileId,
    createdAt: timestamp,
  }));
  const relationship = (suffix, fromProfileId, toProfileId, affection, rivalry, status) => ({
    id: `relation_${suffix}`,
    fromProfileId,
    toProfileId,
    affection,
    rivalry,
    status,
    history: [{ at: timestamp, reason: 'Relation initialisée pour la démonstration', affectionDelta: affection, rivalryDelta: rivalry }],
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  const relationships = [
    relationship('camille_elizabeth', demoProfileId, 'prf_elizabeth_olsen', 32, 0, 'ami'),
    relationship('camille_vivi', demoProfileId, 'prf_nefertari_vivi', 18, 0, 'neutral'),
    relationship('camille_hermione', demoProfileId, 'prf_hermione_granger', 12, 8, 'neutral'),
    relationship('elizabeth_vivi', 'prf_elizabeth_olsen', 'prf_nefertari_vivi', 45, 0, 'ami'),
  ];
  const conversations = [
    {
      id: 'conv_demo_elizabeth',
      participantProfileIds: [demoProfileId, 'prf_elizabeth_olsen'],
      messages: [
        { id: 'msg_seed_1', senderProfileId: 'prf_elizabeth_olsen', body: 'Bonjour Camille, ravi de faire ta connaissance dans cet univers simulé.', createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString() },
        { id: 'msg_seed_2', senderProfileId: demoProfileId, body: 'Bonjour ! J’ai beaucoup aimé ton parcours d’actrice.', createdAt: new Date(Date.now() - 4.8 * 60 * 60 * 1000).toISOString() },
        { id: 'msg_seed_3', senderProfileId: 'prf_elizabeth_olsen', body: 'Merci ! Et toi, quel film te fait toujours réfléchir ?', createdAt: new Date(Date.now() - 4.6 * 60 * 60 * 1000).toISOString() },
      ],
      context: { lastTopic: 'cinéma', messageCount: 3 },
      createdAt: timestamp,
      updatedAt: new Date(Date.now() - 4.6 * 60 * 60 * 1000).toISOString(),
    },
  ];
  const places = [
    { id: 'lieu_cafe', name: 'Café Lumière', description: 'Un salon chaleureux pour discuter autour d’un café.', imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80' },
    { id: 'lieu_parc', name: 'Parc des Rives', description: 'Un grand parc pour se promener et rencontrer du monde.', imageUrl: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80' },
    { id: 'lieu_rooftop', name: 'Rooftop Horizon', description: 'Une terrasse avec vue pour les rencontres en soirée.', imageUrl: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=80' },
    { id: 'lieu_librairie', name: 'Librairie Page 27', description: 'Un lieu calme pour parler livres et histoires de fiction.', imageUrl: 'https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=1200&q=80' },
  ];
  const events = [
    {
      id: 'event_cine',
      placeId: 'lieu_cafe',
      title: 'Rencontre cinéma et conversations',
      description: 'Une rencontre simulée pour échanger sur les films préférés.',
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      createdByProfileId: 'prf_elizabeth_olsen',
      attendees: [demoProfileId, 'prf_nefertari_vivi'],
      createdAt: timestamp,
    },
    {
      id: 'event_livres',
      placeId: 'lieu_librairie',
      title: 'Club des lectures de fantasy',
      description: 'Un rendez-vous pour parler mangas, romans et univers fantastiques.',
      date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      createdByProfileId: 'prf_hermione_granger',
      attendees: ['prf_nefertari_vivi'],
      createdAt: timestamp,
    },
  ];
  const notifications = [
    { id: 'notif_bienvenue', recipientProfileId: demoProfileId, type: 'bienvenue', body: 'Bienvenue dans À Deux ! Votre espace de simulation sociale est prêt.', link: '#feed', read: false, createdAt: timestamp },
    { id: 'notif_abonnement', recipientProfileId: demoProfileId, type: 'abonnement', body: 'Elizabeth Olsen a commencé à vous suivre.', link: '#catalogue', read: false, createdAt: timestamp },
    { id: 'notif_evenement', recipientProfileId: demoProfileId, type: 'evenement', body: 'Une nouvelle rencontre cinéma est prévue au Café Lumière.', link: '#world', read: false, createdAt: timestamp },
  ];
  return {
    version: 1,
    users: [{
      id: 'usr_demo',
      username: 'demo',
      email: 'demo@a-deux.local',
      displayName: 'Camille',
      passwordSalt: demoCredentials.salt,
      passwordHash: demoCredentials.hash,
      profileId: demoProfileId,
      isDemo: true,
      createdAt: timestamp,
    }],
    sessions: [],
    profiles,
    posts,
    follows,
    relationships,
    conversations,
    places,
    events,
    notifications,
    settings: {
      apiKeys: {
        braveSearchApiKey: '',
        googleSearchApiKey: '',
        googleSearchCx: '',
      },
      simulation: {
        autoPost: true,
        intervalMinutes: 60,
      },
    },
    meta: {
      simulationCount: 0,
      lastSimulationAt: null,
    },
  };
}

module.exports = { createSeedData, createCatalogue, profileId, catalogueEntries };
