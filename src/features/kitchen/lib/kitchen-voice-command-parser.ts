import type { KitchenTicket } from '../services/kitchen-api';

export type KitchenNextStatus = 'Preparing' | 'Ready' | 'HandedOver';

export type KitchenVoiceCommandResult =
  | { type: 'matched'; ticket: KitchenTicket; nextStatus: KitchenNextStatus; actionLabel: string }
  | { type: 'ambiguous'; message: string; candidates: KitchenTicket[] }
  | { type: 'not-found'; message: string }
  | { type: 'missing-action'; message: string }
  | { type: 'invalid-transition'; ticket: KitchenTicket; message: string };

type ActionIntent = { status: KitchenNextStatus; label: string };

function languageMatches(aliasLanguage: string, selectedLanguage: string): boolean {
  const alias = aliasLanguage.trim().toLowerCase();
  const selected = selectedLanguage.trim().toLowerCase();
  return alias === selected || alias === selected.split('-')[0];
}

const MULTILINGUAL_PRODUCT_ALIASES: Array<{ key: string; aliases: string[] }> = [
  { key: 'espresso', aliases: ['എസ്പ്രസ്സോ', 'எஸ்பிரெசோ', 'ఎస్ప్రెస్సో', 'ಎಸ್ಪ್ರೆಸೊ', 'एस्प्रेसो', 'اسبريسو', 'إسبريسو', 'Espresso'] },
  { key: 'cappuccino', aliases: [
    'കാപ്പുച്ചിനോ', 'கப்புச்சினோ', 'காப்புச்சினோ', 'కాపుచినో', 'కప్పుచినో',
    'ಕ್ಯಾಪುಚಿನೋ', 'ಕಪ್ಪುಚಿನೋ', 'कैप्पुचीनो', 'कैपुचीनो', 'كابتشينو', 'capuchino', 'Cappuccino',
  ] },
  { key: 'cold coffee', aliases: [
    'കോൾഡ് കോഫി', 'குளிர் காபி', 'கோல்ட் காபி', 'చల్లని కాఫీ', 'కోల్డ్ కాఫీ',
    'ತಣ್ಣನೆಯ ಕಾಫಿ', 'ಕೋಲ್ಡ್ ಕಾಫಿ', 'ठंडी कॉफी', 'कोल्ड कॉफी', 'قهوة باردة', 'café froid', 'café glacé', 'café frío', 'Eiskaffee', 'kalter Kaffee',
  ] },
  { key: 'burger', aliases: [
    'வெஜ் பர்கர்', 'பர்கர்', 'వెజ్ బర్గర్', 'బర్గర్', 'ವೆಜ್ ಬರ್ಗರ್', 'ಬರ್ಗರ್',
    'वेज बर्गर', 'बर्गर', 'برغر نباتي', 'برغر', 'burger végétarien', 'hamburguesa vegetariana', 'Veggie Burger',
  ] },
  { key: 'pasta', aliases: ['பாஸ்தா', 'పాస్తా', 'ಪಾಸ್ತಾ', 'पास्ता', 'معكرونة', 'pâtes', 'Nudeln', 'Pasta'] },
  { key: 'fries', aliases: [
    'பிரெஞ்ச் ஃபிரைஸ்', 'ஃபிரைஸ்', 'ఫ్రెంచ్ ఫ్రైస్', 'ఫ్రైస్',
    'ಫ್ರೆಂಚ್ ಫ್ರೈಸ್', 'ಫ್ರೈಸ್', 'फ्रेंच फ्राइज', 'फ्राइज', 'بطاطس مقلية', 'بطاطا مقلية', 'frites', 'patatas fritas', 'Pommes frites', 'Pommes',
  ] },
  { key: 'brownie', aliases: ['பிரவுனி', 'சாக்லேட் பிரவுனி', 'బ్రౌనీ', 'ಬ್ರೌನಿ', 'ब्राउनी', 'براوني', 'brownie', 'Brownie'] },
  { key: 'lime soda', aliases: [
    'லைம் சோடா', 'எலுமிச்சை சோடா', 'లైమ్ సోడా', 'నిమ్మ సోడా',
    'ಲೈಮ್ ಸೋಡಾ', 'ನಿಂಬೆ ಸೋಡಾ', 'लाइम सोडा', 'नींबू सोडा', 'صودا الليمون', 'limonade au citron', 'limonada', 'Zitronenlimonade',
  ] },
];

const HANDOVER_PHRASES = [
  'hand over', 'handed over', 'hand it over', 'dispatch', 'deliver',
  'delivery', 'send out', 'give to waiter', 'send to waiter',
  'കൈമാറുക', 'കൈമാറി', 'ഡെലിവറി നൽകി', 'ഡെലിവറിക്ക് അയക്കുക', 'വെയിറ്റർക്ക് നൽകുക',
  'வெயிட்டரிடம் கொடு', 'வெயிட்டரிடம் கொடுங்கள்', 'டெலிவரிக்கு அனுப்பு', 'அனுப்பிவிடு',
  'వెయిటర్‌కు ఇవ్వండి', 'వెయిటర్ కి ఇవ్వండి', 'డెలివరీకి పంపండి', 'పంపించండి',
  'ವೇಟರ್‌ಗೆ ಕೊಡಿ', 'ವೇಟರ್ ಗೆ ಕೊಡಿ', 'ಹಸ್ತಾಂತರಿಸಿ', 'ಕಳುಹಿಸಿ',
  'वेटर को दो', 'वेटर को दे दो', 'सौंप दो', 'भेज दो', 'डिलीवरी के लिए भेजो',
  'übergeben', 'an den kellner geben', 'an service übergeben', 'ausliefern', 'zur auslieferung',
  'remettre au serveur', 'donner au serveur', 'envoyer en livraison', 'entregar al camarero', 'entregar al repartidor', 'enviar a domicilio', 'سلم للنادل', 'سلّم للنادل', 'أرسل للتوصيل',
];

const READY_PHRASES = [
  'mark ready', 'set ready', 'as ready', 'ready', 'finished', 'finish',
  'done', 'completed', 'റെഡി', 'തയ്യാറായി', 'പൂർത്തിയായി', 'കഴിഞ്ഞു',
  'தயார்', 'தயாராகிவிட்டது', 'முடிந்தது',
  'సిద్ధం', 'సిద్ధంగా ఉంది', 'తయారైంది', 'పూర్తయింది',
  'ಸಿದ್ಧವಾಗಿದೆ', 'ತಯಾರಾಗಿದೆ', 'ಮುಗಿದಿದೆ',
  'तैयार है', 'तैयार', 'हो गया', 'पूरा हुआ',
  'fertig', 'bereit', 'ist fertig', 'ist bereit', 'prêt', 'prête', 'terminé', 'terminée', 'listo', 'lista', 'preparado', 'جاهز', 'جاهزة', 'انتهى',
];

const PREPARING_PHRASES = [
  'start', 'begin', 'prepare', 'preparing', 'cook', 'cooking',
  'start preparing', 'തുടങ്ങുക', 'തുടങ്ങൂ', 'ആരംഭിക്കുക', 'പാചകം തുടങ്ങുക',
  'தொடங்கு', 'ஆரம்பி', 'சமைக்க தொடங்கு', 'தயார் செய்ய தொடங்கு',
  'ప్రారంభించు', 'వండటం ప్రారంభించు', 'తయారు చేయడం ప్రారంభించు',
  'ಪ್ರಾರಂಭಿಸಿ', 'ಅಡುಗೆ ಪ್ರಾರಂಭಿಸಿ', 'ತಯಾರಿಸಲು ಪ್ರಾರಂಭಿಸಿ',
  'शुरू करो', 'शुरू करें', 'पकाना शुरू करो', 'बनाना शुरू करो',
  'starte', 'beginne', 'zubereiten', 'kochen', 'mit der zubereitung beginnen', 'commencer', 'préparer', 'cuisiner', 'empezar', 'preparar', 'cocinar', 'ابدأ', 'ابدأ التحضير', 'حضّر', 'اطبخ',
];

export function normalizeKitchenVoiceText(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function includesPhrase(text: string, phrase: string): boolean {
  return (' ' + text + ' ').includes(' ' + normalizeKitchenVoiceText(phrase) + ' ');
}

function actionFromTranscript(text: string): ActionIntent | null {
  if (HANDOVER_PHRASES.some(phrase => includesPhrase(text, phrase))) {
    return { status: 'HandedOver', label: 'Hand over to service' };
  }
  if (READY_PHRASES.some(phrase => includesPhrase(text, phrase))) {
    return { status: 'Ready', label: 'Mark ready' };
  }
  if (PREPARING_PHRASES.some(phrase => includesPhrase(text, phrase))) {
    return { status: 'Preparing', label: 'Start preparing' };
  }
  return null;
}

function productAliases(productName: string, voiceAliases: KitchenTicket['voiceAliases'], languageCode: string): string[] {
  const name = normalizeKitchenVoiceText(productName);
  const aliases = new Set<string>([name]);
  const words = name.split(' ').filter(Boolean);
  for (const word of words) {
    if (word.length >= 3) aliases.add(word);
  }

  for (const alias of voiceAliases ?? []) {
    if (languageMatches(alias.languageCode, languageCode)) aliases.add(normalizeKitchenVoiceText(alias.phrase));
  }

  for (const entry of MULTILINGUAL_PRODUCT_ALIASES) {
    if (name.includes(entry.key)) {
      for (const alias of entry.aliases) aliases.add(normalizeKitchenVoiceText(alias));
    }
  }
  return [...aliases].filter(Boolean).sort((left, right) => right.length - left.length);
}

function findTicketMatches(text: string, tickets: KitchenTicket[], languageCode: string): KitchenTicket[] {
  return tickets.filter(ticket => {
    const productName = ticket.productName?.trim();
    return Boolean(productName && productAliases(productName, ticket.voiceAliases, languageCode).some(alias => includesPhrase(text, alias)));
  });
}

function trailingOrderDigits(orderNumber: string): string {
  const groups = orderNumber.match(/\d+/g);
  if (!groups?.length) return '';
  return groups[groups.length - 1].replace(/^0+(?=\d)/, '');
}

function transcriptOrderDigits(text: string): string {
  const groups = text.match(/\d+/g);
  if (!groups?.length) return '';
  return groups[groups.length - 1].replace(/^0+(?=\d)/, '');
}

function currentTicketStatus(ticket: KitchenTicket): string {
  return normalizeKitchenVoiceText(ticket.status);
}

function isActionableStatus(ticket: KitchenTicket): boolean {
  return ['queued', 'preparing', 'ready'].includes(currentTicketStatus(ticket));
}

function canMove(ticket: KitchenTicket, target: KitchenNextStatus): boolean {
  const current = currentTicketStatus(ticket);
  return (current === 'queued' && target === 'Preparing') ||
    (current === 'preparing' && target === 'Ready') ||
    (current === 'ready' && target === 'HandedOver');
}

function statusMismatchMessage(ticket: KitchenTicket, action: ActionIntent): string {
  const current = ticket.status;
  if (action.status === 'Preparing') {
    return 'Order ' + ticket.orderNumber + ' · ' + ticket.productName + ' is ' + current + '. Only queued tickets can be started.';
  }
  if (action.status === 'Ready') {
    return 'Order ' + ticket.orderNumber + ' · ' + ticket.productName + ' is ' + current + '. Only preparing tickets can be marked ready.';
  }
  return 'Order ' + ticket.orderNumber + ' · ' + ticket.productName + ' is ' + current + '. Only ready tickets can be handed over.';
}

/**
 * Resolve one voice command against the current branch's live Kitchen tickets.
 * Duplicate products require an order number, and the backend still enforces
 * sequential ticket transitions and branch permissions.
 */
export function parseKitchenVoiceCommand(
  transcript: string,
  tickets: KitchenTicket[],
  languageCode = 'en-IN',
): KitchenVoiceCommandResult {
  const text = normalizeKitchenVoiceText(transcript);
  if (!text) return { type: 'not-found', message: 'No speech was recognized. Try again.' };

  const action = actionFromTranscript(text);
  if (!action) {
    return {
      type: 'missing-action',
      message: 'Say an action such as “start”, “mark ready”, or “hand over” in the selected language.',
    };
  }

  const activeTickets = tickets.filter(isActionableStatus);
  const spokenOrderDigits = transcriptOrderDigits(text);
  let matches = findTicketMatches(text, activeTickets, languageCode);

  if (spokenOrderDigits) {
    matches = matches.filter(ticket => trailingOrderDigits(ticket.orderNumber) === spokenOrderDigits);
    if (matches.length === 0) {
      const orderMatches = activeTickets.filter(ticket =>
        trailingOrderDigits(ticket.orderNumber) === spokenOrderDigits);
      if (orderMatches.length > 0) matches = orderMatches;
    }
  }

  if (matches.length === 0) {
    return {
      type: 'not-found',
      message: 'No active kitchen ticket matched that item and order. Refresh the board or use the ticket buttons.',
    };
  }

  if (matches.length > 1) {
    return {
      type: 'ambiguous',
      message: 'More than one active ticket matches. Say the order number as well.',
      candidates: matches,
    };
  }

  const ticket = matches[0];
  if (!canMove(ticket, action.status)) {
    return { type: 'invalid-transition', ticket, message: statusMismatchMessage(ticket, action) };
  }

  return { type: 'matched', ticket, nextStatus: action.status, actionLabel: action.label };
}
