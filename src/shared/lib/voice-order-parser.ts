import type { OperationalMenu } from '../contracts/operational-menu';

export type VoiceOrderSelection = {
  product: OperationalMenu['products'][number];
  quantity: number;
  spokenName: string;
};

type AliasEntry = { alias: string; product: OperationalMenu['products'][number] };

function languageMatches(aliasLanguage: string, selectedLanguage: string): boolean {
  const alias = aliasLanguage.trim().toLowerCase();
  const selected = selectedLanguage.trim().toLowerCase();
  return alias === selected || alias === selected.split('-')[0];
}

const PRODUCT_ALIASES: Array<{ key: string; aliases: string[] }> = [
  { key: 'espresso', aliases: ['എസ്പ്രസ്സോ', 'எஸ்பிரெசோ', 'ఎస్ప్రెస్సో', 'ಎಸ್ಪ್ರೆಸೊ', 'एस्प्रेसो', 'اسبريسو', 'إسبريسو', 'Espresso'] },
  { key: 'cappuccino', aliases: [
    'കാപ്പുച്ചിനോ', 'கப்புச்சினோ', 'காப்புச்சினோ', 'కాపుచినో', 'కప్పుచినో',
    'ಕ್ಯಾಪುಚಿನೋ', 'ಕಪ್ಪುಚಿನೋ', 'कैप्पुचीनो', 'कैपुचीनो', 'كابتشينو', 'capuchino', 'Cappuccino',
  ] },
  { key: 'cold coffee', aliases: [
    'കോൾഡ് കോഫി', 'குளிர் காபி', 'கோல்ட் காபி',
    'కోల్డ్ కాఫీ', 'చల్లని కాఫీ', 'ಕೋಲ್ಡ್ ಕಾಫಿ', 'ತಣ್ಣನೆಯ ಕಾಫಿ',
    'कोल्ड कॉफी', 'ठंडी कॉफी', 'قهوة باردة', 'café froid', 'café glacé', 'café frío', 'Eiskaffee', 'kalter Kaffee',
  ] },
  { key: 'burger', aliases: [
    'வெஜ் பர்கர்', 'బర్గర్', 'వెజ్ బర్గర్',
    'ವೆಜ್ ಬರ್ಗರ್', 'ಬರ್ಗರ್', 'वेज बर्गर', 'बर्गर', 'برغر نباتي', 'برغر', 'burger végétarien', 'hamburguesa vegetariana', 'Veggie Burger',
  ] },
  { key: 'pasta', aliases: ['പാസ്ത', 'பாஸ்தா', 'పాస్తా', 'ಪಾಸ್ತಾ', 'पास्ता', 'معكرونة', 'pâtes', 'Nudeln', 'Pasta'] },
  { key: 'fries', aliases: [
    'ഫ്രഞ്ച് ഫ്രൈസ്', 'ഫ്രൈസ്', 'பிரெஞ்ச் ஃபிரைஸ்', 'ஃபிரைஸ்',
    'ఫ్రెంచ్ ఫ్రైస్', 'ఫ్రైస్', 'ಫ್ರೆಂಚ್ ಫ್ರೈಸ್', 'ಫ್ರೈಸ್',
    'फ्रेंच फ्राइज', 'फ्राइज', 'بطاطس مقلية', 'بطاطا مقلية', 'frites', 'patatas fritas', 'Pommes', 'Pommes frites',
  ] },
  { key: 'brownie', aliases: ['ബ്രൗണി', 'சாக்லேட் பிரவுனி', 'பிரவுனி', 'బ్రౌనీ', 'ಬ್ರೌನಿ', 'ब्राउनी', 'براوني', 'brownie', 'Brownie'] },
  { key: 'lime soda', aliases: [
    'ലൈം സോഡ', 'നാരങ്ങ സോഡ', 'லைம் சோடா', 'எலுமிச்சை சோடா',
    'లైమ్ సోడా', 'నిమ్మ సోడా', 'ಲೈಮ್ ಸೋಡಾ', 'ನಿಂಬೆ ಸೋಡಾ',
    'लाइम सोडा', 'नींबू सोडा', 'صودا الليمون', 'limonade au citron', 'limonada', 'Zitronenlimonade',
  ] },
];

const QUANTITY_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1,
  two: 2, pair: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ഒന്ന്: 1, ഒരു: 1, രണ്ട്: 2, രണ്ടു: 2, മൂന്ന്: 3, മൂന്നു: 3,
  ஒன்று: 1, ஒரு: 1, இரண்டு: 2, மூன்று: 3, நான்கு: 4, ஐந்து: 5,
  ఒకటి: 1, ఒక: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5,
  ಒಂದು: 1, ಒಂದನ್ನು: 1, ಎರಡು: 2, ಮೂರು: 3, ನಾಲ್ಕು: 4, ಐದು: 5,
  एक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, छह: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  eins: 1, ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5,
  sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10,
  uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  واحد: 1, واحدة: 1, اثنان: 2, اثنين: 2, ثلاثة: 3, أربعة: 4, اربعة: 4, خمسة: 5, ستة: 6, سبعة: 7, ثمانية: 8, تسعة: 9, عشرة: 10,
};

const FILLER_WORDS = new Set([
  'add', 'please', 'order', 'give', 'get', 'want', 'table',
  'ടേബിൾ', 'വേണം', 'തരണം', 'ചേർക്കുക', 'ഓർഡർ',
  'சேர்க்கவும்', 'வேண்டும்', 'ஆர்டர்', 'மேசை',
  'జోడించు', 'కావాలి', 'ఆర్డర్', 'టేబుల్',
  'ಸೇರಿಸಿ', 'ಬೇಕು', 'ಆರ್ಡರ್', 'ಟೇಬಲ್',
  'जोड़ें', 'चाहिए', 'ऑर्डर', 'टेबल', 'ajoutez', 'commander', 'por favor',
  'bitte', 'bestellung', 'tisch', 'hinzufügen', 'ajouter', 'commande', 'table', 'por', 'favor', 'pedido', 'mesa', 'أضف', 'طلب', 'طاولة',
]);

const CONJUNCTIONS = new Set([
  'and', 'plus', 'then', 'ഉം', 'കൂടി', 'പിന്നെ', 'மற்றும்', 'உம்', 'கூட',
  'మరియు', 'కూడా', 'ಮತ್ತು', 'ಹಾಗೂ', 'और', 'तथा', 'und', 'dann', 'plus', 'et', 'y', 'و',
]);

const TABLE_WORDS = new Set(['table', 'ടേബിൾ', 'மேசை', 'టేబుల్', 'ಟೇಬಲ್', 'टेबल', 'tisch', 'mesa', 'table', 'طاولة']);

export function normalizeVoiceText(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function isWordCharacter(value: string | undefined): boolean {
  return Boolean(value && /[\p{L}\p{M}\p{N}]/u.test(value));
}

function getTranslatedAliases(product: OperationalMenu['products'][number]): string[] {
  const identity = normalizeVoiceText(product.name + ' ' + product.sku);
  return PRODUCT_ALIASES.filter(entry => identity.includes(entry.key))
    .flatMap(entry => entry.aliases.map(normalizeVoiceText));
}

function getAliases(product: OperationalMenu['products'][number], languageCode: string): string[] {
  const normalizedName = normalizeVoiceText(product.name);
  const words = normalizedName.split(' ').filter(Boolean);
  const aliases = new Set<string>([normalizedName]);
  for (let index = 0; index < words.length; index += 1) aliases.add(words.slice(index).join(' '));
  for (const alias of getTranslatedAliases(product)) aliases.add(alias);
  for (const alias of product.voiceAliases ?? []) {
    if (languageMatches(alias.languageCode, languageCode)) aliases.add(normalizeVoiceText(alias.phrase));
  }

  const identity = normalizeVoiceText(product.name + ' ' + product.sku);
  if (identity.includes('french fries') || identity.includes('fries')) {
    aliases.add('french fries'); aliases.add('fries');
  }
  if (identity.includes('cappuccino')) aliases.add('cappuccino');
  if (identity.includes('cold coffee')) aliases.add('cold coffee');
  if (identity.includes('veg burger') || identity.includes('burger')) aliases.add('burger');
  if (identity.includes('lime soda')) aliases.add('lime soda');

  const expanded = new Set<string>();
  for (const alias of aliases) {
    if (alias.length < 2) continue;
    expanded.add(alias);
    if (/^[a-z0-9 ]+$/i.test(alias) && !alias.endsWith('s')) expanded.add(alias + 's');
  }
  return [...expanded].sort((left, right) => right.length - left.length);
}

function findAliases(text: string, products: OperationalMenu['products'], languageCode: string): Array<AliasEntry & { start: number; end: number }> {
  const candidates: Array<AliasEntry & { start: number; end: number }> = [];
  for (const product of products) {
    for (const alias of getAliases(product, languageCode)) {
      let fromIndex = 0;
      while (fromIndex < text.length) {
        const start = text.indexOf(alias, fromIndex);
        if (start < 0) break;
        const end = start + alias.length;
        if (!isWordCharacter(text[start - 1]) && !isWordCharacter(text[end])) {
          candidates.push({ alias, product, start, end });
        }
        fromIndex = start + 1;
      }
    }
  }

  candidates.sort((left, right) =>
    left.start - right.start || right.alias.length - left.alias.length ||
    left.product.id.localeCompare(right.product.id));

  const selected: Array<AliasEntry & { start: number; end: number }> = [];
  for (const candidate of candidates) {
    if (selected.some(item => candidate.start < item.end && candidate.end > item.start)) continue;
    selected.push(candidate);
  }

  return selected.filter(candidate =>
    !products.some(other => other.id !== candidate.product.id && getAliases(other, languageCode).includes(candidate.alias)));
}

function quantityFromContext(context: string): number | null {
  const tokens = normalizeVoiceText(context).split(' ').filter(Boolean);
  for (let index = tokens.length - 1; index >= Math.max(0, tokens.length - 3); index -= 1) {
    const token = tokens[index];
    if (FILLER_WORDS.has(token) || CONJUNCTIONS.has(token)) continue;
    const numeric = /^\d{1,2}$/.test(token) ? Number(token) : QUANTITY_WORDS[token];
    if (numeric && numeric >= 1 && numeric <= 20) {
      if (index > 0 && TABLE_WORDS.has(tokens[index - 1])) continue;
      return numeric;
    }
    break;
  }
  return null;
}

export function parseVoiceOrder(
  transcript: string,
  products: OperationalMenu['products'],
  languageCode = 'en-IN',
): VoiceOrderSelection[] {
  const normalized = normalizeVoiceText(transcript);
  if (!normalized || products.length === 0) return [];
  const matches = findAliases(normalized, products, languageCode);
  if (matches.length === 0) return [];

  const selections = new Map<string, VoiceOrderSelection>();
  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const previousEnd = index === 0 ? 0 : matches[index - 1].end;
    const nextStart = index === matches.length - 1 ? normalized.length : matches[index + 1].start;
    const before = normalized.slice(previousEnd, match.start);
    const after = normalized.slice(match.end, nextStart);
    const quantity = quantityFromContext(before) ?? quantityFromContext(after) ?? 1;
    const current = selections.get(match.product.id);
    if (current) current.quantity = Math.min(99, current.quantity + quantity);
    else selections.set(match.product.id, { product: match.product, quantity, spokenName: match.alias });
  }
  return [...selections.values()];
}
