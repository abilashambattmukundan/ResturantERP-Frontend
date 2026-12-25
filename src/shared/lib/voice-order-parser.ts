import type { OperationalMenu } from '../contracts/operational-menu';

export type VoiceOrderSelection = {
  product: OperationalMenu['products'][number];
  quantity: number;
  spokenName: string;
};

type AliasEntry = { alias: string; product: OperationalMenu['products'][number] };

const MALAYALAM_ALIASES: Array<{ key: string; aliases: string[] }> = [
  { key: 'espresso', aliases: ['എസ്പ്രസ്സോ', 'എസ്പ്രെസോ'] },
  { key: 'cappuccino', aliases: ['കാപ്പുച്ചിനോ', 'കപ്പുച്ചിനോ'] },
  { key: 'cold coffee', aliases: ['കോൾഡ് കോഫി', 'തണുത്ത കാപ്പി'] },
  { key: 'burger', aliases: ['വെജ് ബർഗർ', 'വെജിറ്റബിൾ ബർഗർ', 'ബർഗർ'] },
  { key: 'pasta', aliases: ['പാസ്ത', 'പാസ്താ'] },
  { key: 'fries', aliases: ['ഫ്രഞ്ച് ഫ്രൈസ്', 'ഫ്രൈസ്'] },
  { key: 'brownie', aliases: ['ബ്രൗണി', 'ചോക്ലേറ്റ് ബ്രൗണി'] },
  { key: 'lime soda', aliases: ['ലൈം സോഡ', 'നാരങ്ങ സോഡ', 'ഫ്രഷ് ലൈം സോഡ'] },
];

const QUANTITY_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1,
  two: 2, pair: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ഒന്ന്: 1, ഒരു: 1, രണ്ട്: 2, രണ്ടു: 2, മൂന്ന്: 3, മൂന്നു: 3,
  നാല്: 4, നാലു: 4, അഞ്ച്: 5, അഞ്ചു: 5, ആറ്: 6, ആറു: 6,
  ഏഴ്: 7, ഏഴു: 7, എട്ട്: 8, എട്ടു: 8, ഒൻപത്: 9, ഒമ്പത്: 9,
  പത്ത്: 10, പത്തു: 10,
};

const FILLER_WORDS = new Set([
  'add', 'please', 'order', 'give', 'get', 'want', 'table',
  'ടേബിൾ', 'വേണം', 'തരണം', 'ചേർക്കുക', 'ഓർഡർ',
]);

export function normalizeVoiceText(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function isWordCharacter(value: string | undefined): boolean {
  return Boolean(value && /[\p{L}\p{M}\p{N}]/u.test(value));
}

function getMalayalamAliases(product: OperationalMenu['products'][number]): string[] {
  const identity = normalizeVoiceText(product.name + ' ' + product.sku);
  return MALAYALAM_ALIASES.filter(entry => identity.includes(entry.key)).flatMap(entry => entry.aliases);
}

function getAliases(product: OperationalMenu['products'][number]): string[] {
  const words = normalizeVoiceText(product.name).split(' ').filter(Boolean);
  const aliases = new Set<string>();
  aliases.add(normalizeVoiceText(product.name));
  for (let index = 0; index < words.length; index += 1) aliases.add(words.slice(index).join(' '));
  for (const alias of getMalayalamAliases(product)) aliases.add(normalizeVoiceText(alias));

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

function findAliases(text: string, products: OperationalMenu['products']): Array<AliasEntry & { start: number; end: number }> {
  const candidates: Array<AliasEntry & { start: number; end: number }> = [];
  for (const product of products) {
    for (const alias of getAliases(product)) {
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
    !products.some(other => other.id !== candidate.product.id && getAliases(other).includes(candidate.alias)));
}

function quantityFromContext(context: string): number | null {
  const tokens = normalizeVoiceText(context).split(' ').filter(Boolean);
  for (let index = tokens.length - 1; index >= Math.max(0, tokens.length - 3); index -= 1) {
    const token = tokens[index];
    if (FILLER_WORDS.has(token)) continue;
    const numeric = /^\d{1,2}$/.test(token) ? Number(token) : QUANTITY_WORDS[token];
    if (numeric && numeric >= 1 && numeric <= 20) {
      if (index > 0 && (tokens[index - 1] === 'table' || tokens[index - 1] === 'ടേബിൾ')) continue;
      return numeric;
    }
    if (!/^(and|plus|then|ഉം|കൂടി|പിന്നെ)$/.test(token)) break;
  }
  return null;
}

export function parseVoiceOrder(
  transcript: string,
  products: OperationalMenu['products'],
): VoiceOrderSelection[] {
  const normalized = normalizeVoiceText(transcript);
  if (!normalized || products.length === 0) return [];
  const matches = findAliases(normalized, products);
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
