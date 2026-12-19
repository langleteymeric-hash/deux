const { id, cleanText, normalizeText } = require('./utils');

const STOP_WORDS = new Set(['bonjour', 'salut', 'cest', 'cette', 'avec', 'pour', 'dans', 'vous', 'votre', 'comme', 'mais', 'dont', 'sur', 'une', 'des', 'les', 'aux', 'au', 'du', 'le', 'la', 'est', 'sont', 'etre', 'fait', 'faire', 'tres', 'plus', 'tout', 'toute']);

function topicOf(message) {
  const words = normalizeText(message)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !STOP_WORDS.has(word));
  return words[0] || '';
}

function generateChoices(profile, userMessage, messageCount) {
  if (messageCount % 2 !== 0) return [];
  const topic = topicOf(userMessage) || profile.interests?.[0] || 'nos passions';
  return [
    { id: id('choix'), label: `Parler davantage de ${topic}` },
    { id: id('choix'), label: 'Proposer une rencontre au Café Lumière' },
  ];
}

function localReply(profile, conversation, userMessage, targetName) {
  const text = normalizeText(userMessage);
  const interests = Array.isArray(profile.interests) && profile.interests.length ? profile.interests : ['les rencontres', 'les histoires'];
  const topic = topicOf(userMessage) || conversation.context?.lastTopic || interests[0];
  const previousTopic = conversation.context?.lastTopic;
  const messageCount = (conversation.messages || []).length;
  if (/bonjour|salut|hello|coucou/.test(text) && messageCount <= 2) {
    return `Bonjour ${targetName} ! Ravie de parler avec toi dans cet univers simulé. Qu’aimes-tu parmi ${interests.join(' et ')} ?`;
  }
  if (/comment ca va|comment vas|ca va/.test(text)) return 'Ça va très bien, merci ! J’ai envie de découvrir de nouvelles histoires avec toi.';
  if (/merci/.test(text)) return 'Avec plaisir ! C’est un vrai plaisir d’échanger avec toi.';
  if (/film|cinema|serie/.test(text)) return 'Le cinéma me passionne, surtout les histoires qui nous font réfléchir. Toi, quel film te marque le plus ?';
  if (/musique|chanson|chant/.test(text)) return 'La musique crée des moments inoubliables. J’adore échanger sur les chansons qui nous ressemblent.';
  if (/rencontrer|rendez.?vous|sortie|rencard|date/.test(text)) return 'Avec plaisir ! On pourrait se retrouver au Café Lumière ou au Parc des Rives. Qu’est-ce qui te tente ?';
  if (/raconte|parle|parles|quel|quelle|comment/.test(text)) {
    return `Dans notre simulation, ${profile.name} aime ${interests.join(', ')}. ${profile.bio || 'J’ai hâte de faire ta connaissance.'}`;
  }
  const memory = previousTopic && previousTopic !== topic ? ` Je me souviens aussi de notre échange sur « ${previousTopic} ».` : '';
  const question = messageCount % 3 === 0 ? ' Qu’en penses-tu ?' : '';
  return `Je retiens ce que tu dis sur « ${topic} ».${memory} C’est un sujet qui donne envie d’en parler plus longtemps.${question}`;
}

async function generateConversationResponse({
  profile,
  conversation,
  userMessage,
  targetName = 'Camille',
  apiKey = '',
  baseUrl = '',
  fetchImpl = fetch,
}) {
  const choices = generateChoices(profile, userMessage, (conversation.messages || []).length);
  if (apiKey) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const root = (baseUrl || 'https://api.mistral.ai/v1').replace(/\/$/, '');
      const recentMessages = (conversation.messages || []).slice(-8).map((message) => ({
        role: message.senderProfileId === profile.id ? 'assistant' : 'user',
        content: cleanText(message.body, 1500),
      }));
      const response = await fetchImpl(`${root}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'mistral-small-latest',
          temperature: 0.8,
          max_tokens: 220,
          messages: [
            {
              role: 'system',
              content: `Tu incarnes ${profile.name}, un personnage de fiction dans une application de simulation sociale. Réponds en français avec ${profile.communicationStyle || 'une manière de parler naturelle et variée'}. Appuie-toi sur sa personnalité (${profile.personality || 'bienveillante'}), ses goûts (${(profile.interests || []).join(', ')}), son histoire (${profile.history || profile.bio || ''}) et les messages récents. Ne prétends jamais être une personne réelle. Évite les réponses répétitives et les questions automatiques à chaque message. Les relations amoureuses sont non explicites, réservées aux adultes consentants ; aucun contenu sexuel ou intime explicite n’est autorisé.`,
            },
            ...recentMessages,
            { role: 'user', content: cleanText(userMessage, 1500) },
          ],
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const body = cleanText(data.choices?.[0]?.message?.content, 2000);
      if (body) return { body, choices, mode: 'ia' };
      throw new Error('Réponse IA vide');
    } catch {
      return {
        body: localReply(profile, conversation, userMessage, targetName),
        choices,
        mode: 'local',
        warning: 'Le service IA distant est indisponible ; le mode local de secours a été utilisé.',
      };
    } finally {
      clearTimeout(timeout);
    }
  }
  return { body: localReply(profile, conversation, userMessage, targetName), choices, mode: 'local' };
}

module.exports = { generateConversationResponse, localReply, generateChoices, topicOf };
