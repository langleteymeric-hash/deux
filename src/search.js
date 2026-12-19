const { cleanText, normalizeText, slugify, safeImageUrl, safeHttpUrl } = require('./utils');

const REQUEST_TIMEOUT_MS = 8000;

function nameVariants(query) {
  const original = cleanText(query, 120).replace(/\s+/g, ' ');
  if (!original) return [];
  const withoutAccents = normalizeText(original);
  const variants = new Set([original, withoutAccents, original.replace(/ /g, '-')]);
  const parts = original.split(' ');
  if (parts.length === 2) {
    variants.add(`${parts[1]}, ${parts[0]}`);
    variants.add(`${parts[1]} ${parts[0]}`);
  }
  if (parts.length > 2) {
    variants.add(parts.slice(1).join(' '));
    variants.add(parts[parts.length - 1]);
  }
  return [...variants].filter(Boolean).slice(0, 6);
}

function isPlausibleCharacter(result) {
  const titleText = normalizeText(result.name || result.title || '');
  const text = normalizeText(`${result.name || result.title || ''} ${result.bio || result.description || ''}`);
  if (!text.trim()) return false;
  const humanPattern = /actrice|actress|acteur|actor|chanteuse|singer|chanteur|influenceuse|influencer|personnalite publique|personne publique|public figure|femme|woman|mannequin|model|personnage|heroine|character/;
  const badPattern = /\b(ville|commune|pays|capitale|fleuve|riviere|bateau|navire|vaisseau|avion|album|chanson|entreprise|societe|association|stade|aeroport|gare|liste de|list of|equipage|crew|groupe)\b/;
  const mediaPattern = /\b(film|serie|album|chanson|jeu video|video game)\b/;
  const characterWord = /personnage|heroine|character/;
  if (badPattern.test(titleText)) return false;
  if (mediaPattern.test(titleText) && !characterWord.test(text)) return false;
  return humanPattern.test(text);
}

function categoryFromText(value) {
  const text = normalizeText(value);
  if (/chanteuse virtuelle|virtual singer/.test(text)) return 'Chanteuse virtuelle';
  if (/actrice|actress/.test(text)) return 'Actrice';
  if (/acteur|actor/.test(text)) return 'Acteur';
  if (/chanteuse|singer/.test(text)) return 'Chanteuse';
  if (/chanteur/.test(text)) return 'Chanteur';
  if (/influenceuse|influencer/.test(text)) return 'Influenceuse';
  if (/manga/.test(text)) return 'Manga';
  if (/anime/.test(text)) return 'Anime';
  if (/jeu video|video game/.test(text)) return 'Jeu vidéo';
  if (/serie|television|tv series/.test(text)) return 'Série';
  if (/film|movie/.test(text)) return 'Film';
  if (/personnalite publique|public figure/.test(text)) return 'Personnalité publique';
  return 'Personnage';
}

function realPersonFromText(value) {
  const text = normalizeText(value);
  if (/personnage de fiction|fictional character|manga character|anime character|video game character|jeu video character/.test(text)) {
    return false;
  }
  return /actrice|actress|acteur|actor|chanteuse|singer|chanteur|influenceuse|influencer|personnalite publique|personne publique|public figure|femme|woman|mannequin|model/.test(text);
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'ADeux/1.0 (recherche de profils simulés)',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchJson(url, options = {}) {
  const response = await fetchWithTimeout(url, options);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function fetchText(url, options = {}) {
  const response = await fetchWithTimeout(url, options);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function decodeHtml(value) {
  const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return cleanText(value, 2000)
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
      if (entity[0] === '#') {
        const radix = entity[1] === 'x' || entity[1] === 'X' ? 16 : 10;
        const code = Number.parseInt(entity.slice(radix === 16 ? 2 : 1), radix);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      return entities[entity.toLowerCase()] || match;
    })
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeResultUrl(value) {
  let url = cleanText(value, 2000);
  if (url.startsWith('//')) url = `https:${url}`;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('duckduckgo.com') && parsed.pathname === '/l/') {
      return safeHttpUrl(parsed.searchParams.get('uddg') || '');
    }
    return safeHttpUrl(url);
  } catch {
    return '';
  }
}

async function wikipediaSearch(variant) {
  const sources = [
    { label: 'Wikipédia FR', base: 'https://fr.wikipedia.org/w/api.php', urlBase: 'https://fr.wikipedia.org/wiki/' },
    { label: 'Wikipedia EN', base: 'https://en.wikipedia.org/w/api.php', urlBase: 'https://en.wikipedia.org/wiki/' },
  ];
  const responses = await Promise.allSettled(sources.map((source) => {
    const parameters = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: variant,
      gsrlimit: '4',
      prop: 'extracts|pageimages',
      exintro: '1',
      explaintext: '1',
      piprop: 'thumbnail',
      pithumbsize: '400',
      redirects: '1',
      format: 'json',
      origin: '*',
    });
    return fetchJson(`${source.base}?${parameters.toString()}`);
  }));
  const results = [];
  responses.forEach((response, index) => {
    if (response.status !== 'fulfilled') return;
    const pages = response.value?.query?.pages ? Object.values(response.value.query.pages) : [];
    pages.forEach((page) => {
      const item = {
        name: cleanText(page.title, 160),
        bio: cleanText(page.extract, 700),
        photoUrl: safeImageUrl(page.thumbnail?.source || ''),
        source: sources[index].label,
        sourceUrl: `${sources[index].urlBase}${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
      };
      if (isPlausibleCharacter(item)) results.push(item);
    });
  });
  return results;
}

async function wikidataSearch(variant) {
  const parameters = new URLSearchParams({
    action: 'wbsearchentities',
    search: variant,
    language: 'fr',
    uselang: 'fr',
    format: 'json',
    limit: '6',
    type: 'item',
  });
  const data = await fetchJson(`https://www.wikidata.org/w/api.php?${parameters.toString()}`);
  return (data.search || []).map((item) => ({
    name: cleanText(item.label, 160),
    bio: cleanText(item.description, 500),
    photoUrl: '',
    source: 'Wikidata',
    sourceUrl: `https://www.wikidata.org/wiki/${item.id}`,
  })).filter(isPlausibleCharacter);
}

async function duckDuckGoSearch(variant) {
  const query = `${variant} actrice chanteuse personnage fiction`;
  const html = await fetchText(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    headers: { Accept: 'text/html' },
  });
  const results = [];
  const pattern = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    const url = normalizeResultUrl(match[1]);
    const name = decodeHtml(match[2]);
    const after = html.slice(pattern.lastIndex, pattern.lastIndex + 2500);
    const snippetMatch = after.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(a|div)>/);
    const item = {
      name,
      bio: snippetMatch ? decodeHtml(snippetMatch[1]) : '',
      photoUrl: '',
      source: 'DuckDuckGo',
      sourceUrl: url,
    };
    if (url && isPlausibleCharacter(item)) results.push(item);
  }
  return results.slice(0, 6);
}

async function braveSearch(variant, apiKey) {
  const query = `${variant} actrice chanteuse personnage fiction`;
  const parameters = new URLSearchParams({ q: query, count: '6' });
  const data = await fetchJson(`https://api.search.brave.com/res/v1/web/search?${parameters.toString()}`, {
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey,
    },
  });
  return (data.web?.results || []).map((item) => ({
    name: cleanText(item.title, 160),
    bio: cleanText(item.description, 700),
    photoUrl: '',
    source: 'Brave Search',
    sourceUrl: safeHttpUrl(item.url),
  })).filter((item) => item.sourceUrl && isPlausibleCharacter(item));
}

async function googleSearch(variant, apiKey, cx) {
  const query = `${variant} actrice chanteuse personnage fiction`;
  const parameters = new URLSearchParams({
    key: apiKey,
    cx,
    q: query,
    num: '6',
  });
  const data = await fetchJson(`https://www.googleapis.com/customsearch/v1?${parameters.toString()}`);
  return (data.items || []).map((item) => ({
    name: cleanText(item.title, 160),
    bio: cleanText(item.snippet, 700),
    photoUrl: safeImageUrl(item.image?.thumbnailLink || item.pagemap?.metatags?.[0]?.og_image || ''),
    source: 'Google Search',
    sourceUrl: safeHttpUrl(item.link),
  })).filter((item) => item.sourceUrl && isPlausibleCharacter(item));
}

async function anilistSearch(variant) {
  const query = 'query ($search: String) { Character(search: $search) { id name { full alternative } description image { large } siteUrl gender age } }';
  const data = await fetchJson('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify({ query, variables: { search: variant } }),
  });
  const character = data.data?.Character;
  if (!character) return [];
  const alternativeNames = (character.name?.alternative || []).map((name) => cleanText(name, 160)).filter(Boolean);
  const item = {
    name: cleanText(character.name?.full, 160),
    bio: `Personnage de fiction. ${decodeHtml(character.description || '')}`,
    photoUrl: safeImageUrl(character.image?.large || ''),
    source: 'AniList',
    sourceUrl: safeHttpUrl(character.siteUrl),
    alternativeNames,
    work: '',
  };
  return item.sourceUrl && isPlausibleCharacter(item) ? [item] : [];
}

async function jikanSearch(variant) {
  const parameters = new URLSearchParams({ q: variant, limit: '5' });
  const data = await fetchJson(`https://api.jikan.moe/v4/characters?${parameters.toString()}`);
  return (data.data || []).map((item) => ({
    name: cleanText(item.name, 160),
    bio: `Personnage de fiction. ${decodeHtml(item.about || '')}`,
    photoUrl: safeImageUrl(item.images?.jpg?.image_url || ''),
    source: 'Jikan / MyAnimeList',
    sourceUrl: safeHttpUrl(item.url),
    alternativeNames: (item.titles || []).map((title) => cleanText(title, 160)).filter(Boolean),
    work: '',
  })).filter((item) => item.sourceUrl && isPlausibleCharacter(item));
}

async function tmdbSearch(variant, apiKey) {
  const parameters = new URLSearchParams({
    api_key: apiKey,
    query: variant,
    include_adult: 'false',
    language: 'fr-FR',
  });
  const data = await fetchJson(`https://api.themoviedb.org/3/search/person?${parameters.toString()}`);
  return (data.results || []).map((item) => ({
    name: cleanText(item.name, 160),
    bio: `Acteur ou actrice de cinéma et de télévision. Travaux connus : ${(item.known_for || []).map((work) => work.title || work.name).filter(Boolean).join(', ')}.`,
    photoUrl: safeImageUrl(item.profile_path ? `https://image.tmdb.org/t/p/w500${item.profile_path}` : ''),
    source: 'TMDB',
    sourceUrl: `https://www.themoviedb.org/person/${item.id}`,
    work: (item.known_for || []).map((work) => work.title || work.name).filter(Boolean).join(', '),
    alternativeNames: [],
  })).filter((item) => item.sourceUrl && isPlausibleCharacter(item));
}

function mergeResults(results) {
  const merged = new Map();
  results.forEach((result) => {
    const key = normalizeText(result.name);
    if (!key) return;
    const text = `${result.name} ${result.bio}`;
    const existing = merged.get(key);
    if (existing) {
      existing.bio = existing.bio || result.bio;
      existing.photoUrl = existing.photoUrl || result.photoUrl;
      existing.sourceUrls = [...new Set([...existing.sourceUrls, result.sourceUrl].filter(Boolean))];
      existing.sources = [...new Set([...existing.sources, result.source])];
      existing.work = existing.work || result.work || '';
      existing.alternativeNames = [...new Set([...(existing.alternativeNames || []), ...(result.alternativeNames || [])])];
      existing.gallery = [...new Set([...(existing.gallery || []), ...(result.photoUrl ? [result.photoUrl] : [])])];
      existing.variantsUsed = [...new Set([...(existing.variantsUsed || []), ...(result.variantsUsed || [])])];
      return;
    }
    merged.set(key, {
      searchKey: `search_${slugify(result.name)}`,
      name: cleanText(result.name, 160),
      category: categoryFromText(text),
      realPerson: realPersonFromText(text),
      bio: cleanText(result.bio, 700),
      photoUrl: safeImageUrl(result.photoUrl),
      source: result.source,
      sources: [result.source],
      sourceUrl: result.sourceUrl,
      sourceUrls: [result.sourceUrl].filter(Boolean),
      work: cleanText(result.work, 300),
      alternativeNames: result.alternativeNames || [],
      gallery: result.photoUrl ? [result.photoUrl] : [],
      variantsUsed: result.variantsUsed || [],
      simulation: true,
    });
  });
  return [...merged.values()].slice(0, 24);
}

async function searchCharacters(query, keys = {}) {
  const variants = nameVariants(query).slice(0, 3);
  if (!variants.length) {
    return { query: '', variants: [], results: [], warnings: ['Saisissez un nom pour lancer la recherche.'] };
  }
  const tasks = [];
  variants.forEach((variant) => {
    tasks.push({ label: `Wikipédia (${variant})`, promise: wikipediaSearch(variant).then((items) => items.map((item) => ({ ...item, variantsUsed: [variant] }))) });
    tasks.push({ label: `Wikidata (${variant})`, promise: wikidataSearch(variant).then((items) => items.map((item) => ({ ...item, variantsUsed: [variant] }))) });
  });
  tasks.push({ label: 'DuckDuckGo', promise: duckDuckGoSearch(variants[0]).then((items) => items.map((item) => ({ ...item, variantsUsed: [variants[0]] }))) });
  tasks.push({ label: 'AniList', promise: anilistSearch(variants[0]).then((items) => items.map((item) => ({ ...item, variantsUsed: [variants[0]] }))) });
  tasks.push({ label: 'Jikan / MyAnimeList', promise: jikanSearch(variants[0]).then((items) => items.map((item) => ({ ...item, variantsUsed: [variants[0]] }))) });
  if (keys.tmdbApiKey) {
    tasks.push({ label: 'TMDB', promise: tmdbSearch(variants[0], keys.tmdbApiKey).then((items) => items.map((item) => ({ ...item, variantsUsed: [variants[0]] }))) });
  }
  if (keys.braveSearchApiKey) {
    tasks.push({ label: 'Brave Search', promise: braveSearch(variants[0], keys.braveSearchApiKey).then((items) => items.map((item) => ({ ...item, variantsUsed: [variants[0]] }))) });
  }
  if (keys.googleSearchApiKey && keys.googleSearchCx) {
    tasks.push({ label: 'Google Search', promise: googleSearch(variants[0], keys.googleSearchApiKey, keys.googleSearchCx).then((items) => items.map((item) => ({ ...item, variantsUsed: [variants[0]] }))) });
  }
  const settled = await Promise.allSettled(tasks.map((task) => task.promise));
  const warnings = [];
  const results = [];
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      results.push(...result.value);
    } else {
      warnings.push(`${tasks[index].label} est momentanément indisponible.`);
    }
  });
  const normalizedQueries = [...new Set(nameVariants(query).map(normalizeText))];
  const rankedResults = mergeResults(results)
    .map((result) => {
      const names = [result.name, ...(result.alternativeNames || [])].map(normalizeText).filter(Boolean);
      let score = 0;
      normalizedQueries.forEach((normalizedQuery) => {
        if (names.includes(normalizedQuery)) score = Math.max(score, 3);
        else if (names.some((name) => name.includes(normalizedQuery))) score = Math.max(score, 2);
        else if (names.some((name) => normalizedQuery.includes(name))) score = Math.max(score, 1);
      });
      return { result, score };
    })
    .filter((item) => item.score > 0)
    .sort((first, second) => second.score - first.score || first.result.name.localeCompare(second.result.name, 'fr'))
    .map((item) => item.result);
  return {
    query: cleanText(query, 120),
    variants,
    results: rankedResults,
    warnings,
  };
}

module.exports = {
  nameVariants,
  isPlausibleCharacter,
  categoryFromText,
  realPersonFromText,
  searchCharacters,
  mergeResults,
  anilistSearch,
  jikanSearch,
  tmdbSearch,
};
