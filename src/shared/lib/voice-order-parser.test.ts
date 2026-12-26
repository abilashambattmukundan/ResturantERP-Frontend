import { describe, expect, it } from 'vitest';
import type { OperationalMenu } from '../contracts/operational-menu';
import { normalizeVoiceText, parseVoiceOrder } from './voice-order-parser';

const products = [
  {
    id: 'coffee-1', sku: 'CAPPUCCINO', name: 'Cappuccino', description: '',
    voiceAliases: [
      { languageCode: 'ml-IN', phrase: 'കാപ്പുച്ചിനോ' },
      { languageCode: 'ta-IN', phrase: 'கப்புச்சினோ' },
      { languageCode: 'te-IN', phrase: 'కాపుచినో' },
      { languageCode: 'kn-IN', phrase: 'ಕ್ಯಾಪುಚினో' },
      { languageCode: 'hi-IN', phrase: 'कैपुचीनो' },
      { languageCode: 'de-DE', phrase: 'Milchkaffee' },
      { languageCode: 'fr-FR', phrase: 'café cappuccino' },
      { languageCode: 'es-ES', phrase: 'capuchino' },
      { languageCode: 'ar-SA', phrase: 'كابتشينو' },
    ],
    fulfilmentType: 'ReadyToServe', kind: 'Standard',
    category: { id: 'beverages', code: 'BEV', name: 'Beverages' },
    variants: [], modifierGroups: [],
    price: { amount: 180, currencyCode: 'INR' },
  },
  {
    id: 'fries-1', sku: 'FRENCH-FRIES', name: 'Classic French Fries', description: '',
    voiceAliases: [
      { languageCode: 'ml-IN', phrase: 'ഫ്രഞ്ച് ഫ്രൈസ്' },
      { languageCode: 'ta-IN', phrase: 'பிரெஞ்ச் ஃபிரைஸ்' },
      { languageCode: 'te-IN', phrase: 'ఫ్రెంచ్ ఫ్రైస్' },
      { languageCode: 'kn-IN', phrase: 'ಫ್ರೆಂಚ್ ಫ್ರೈಸ್' },
      { languageCode: 'hi-IN', phrase: 'फ्रेंच फ्राइज' },
      { languageCode: 'de-DE', phrase: 'Pommes' },
      { languageCode: 'fr-FR', phrase: 'frites' },
      { languageCode: 'es-ES', phrase: 'patatas fritas' },
      { languageCode: 'ar-SA', phrase: 'بطاطس مقلية' },
    ],
    fulfilmentType: 'ReadyToServe', kind: 'Standard',
    category: { id: 'sides', code: 'SIDE', name: 'Sides' },
    variants: [], modifierGroups: [],
    price: { amount: 140, currencyCode: 'INR' },
  },
  {
    id: 'burger-1', sku: 'VEG-BURGER', name: 'Garden Veg Burger', description: '',
    fulfilmentType: 'ReadyToServe', kind: 'Standard',
    category: { id: 'mains', code: 'MAIN', name: 'Mains' },
    variants: [], modifierGroups: [],
    price: { amount: 260, currencyCode: 'INR' },
  },
  {
    id: 'cold-1', sku: 'COLD-COFFEE', name: 'Classic Cold Coffee', description: '',
    fulfilmentType: 'ReadyToServe', kind: 'Standard',
    category: { id: 'beverages', code: 'BEV', name: 'Beverages' },
    variants: [], modifierGroups: [],
    price: { amount: 190, currencyCode: 'INR' },
  },
] as unknown as OperationalMenu['products'];

describe('voice order parser', () => {
  it('normalizes punctuation and repeated whitespace without losing Malayalam text', () => {
    expect(normalizeVoiceText('  TWO,   Cappuccino!  ')).toBe('two cappuccino');
    expect(normalizeVoiceText('രണ്ട് കാപ്പുച്ചിനോ')).toBe('രണ്ട് കാപ്പുച്ചിനോ');
  });

  it('matches canonical English menu names and quantities', () => {
    const result = parseVoiceOrder('Add two cappuccinos and one french fries', products, 'en-IN');
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('uses one as the default quantity when no quantity is spoken', () => {
    const result = parseVoiceOrder('one veg burger and cold coffee', products, 'en-IN');
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['burger-1', 1], ['cold-1', 1],
    ]);
  });

  it('combines repeated mentions of the same item', () => {
    const result = parseVoiceOrder('two cappuccino and one cappuccino', products, 'en-IN');
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(3);
  });

  it('does not select products that are not in the active menu', () => {
    expect(parseVoiceOrder('two pizzas', products, 'en-IN')).toEqual([]);
    expect(parseVoiceOrder('', products, 'en-IN')).toEqual([]);
  });

  it.each([
    ['Malayalam', 'ml-IN', 'രണ്ട് കാപ്പുച്ചിനോ, ഒരു ഫ്രഞ്ച് ഫ്രൈസ്'],
    ['Tamil', 'ta-IN', 'இரண்டு கப்புச்சினோ மற்றும் ஒரு பிரெஞ்ச் ஃபிரைஸ்'],
    ['Telugu', 'te-IN', 'రెండు కాపుచినో మరియు ఒక ఫ్రెంచ్ ఫ్రైస్'],
    ['Kannada', 'kn-IN', 'ಎರಡು ಕ್ಯಾಪುಚಿನೋ ಮತ್ತು ಒಂದು ಫ್ರೆಂಚ್ ಫ್ರೈಸ್'],
    ['Hindi', 'hi-IN', 'दो कैपुचीनो और एक फ्रेंच फ्राइज'],
    ['German', 'de-DE', 'zwei Milchkaffee und eine Pommes'],
    ['French', 'fr-FR', 'deux café cappuccino et une frites'],
    ['Spanish', 'es-ES', 'dos capuchino y una patatas fritas'],
    ['Arabic', 'ar-SA', 'اثنان كابتشينو و واحدة بطاطس مقلية'],
  ])('uses menu-maintained product aliases for %s', (_label, languageCode, transcript) => {
    const result = parseVoiceOrder(transcript, products, languageCode);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches an organization-managed alias for a custom product and selected language', () => {
    const custom = [{
      ...products[0], id: 'custom-1', sku: 'MASALA-DOSA', name: 'Masala Dosa',
      voiceAliases: [{ languageCode: 'ml-IN', phrase: 'മസാല ദോശ' }],
    }] as unknown as OperationalMenu['products'];
    const result = parseVoiceOrder('രണ്ട് മസാല ദോശ', custom, 'ml-IN');
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([['custom-1', 2]]);
  });

  it('does not use an alias maintained for a different language', () => {
    const custom = [{
      ...products[0], id: 'custom-1', sku: 'MASALA-DOSA', name: 'Masala Dosa',
      voiceAliases: [{ languageCode: 'ml-IN', phrase: 'മസാല ദോശ' }],
    }] as unknown as OperationalMenu['products'];
    expect(parseVoiceOrder('മസാല ദോശ', custom, 'de-DE')).toEqual([]);
  });

  it('does not translate an item from a built-in product dictionary', () => {
    const withoutAlias = [{ ...products[0], voiceAliases: [] }] as unknown as OperationalMenu['products'];
    expect(parseVoiceOrder('कप्पुचीनो', withoutAlias, 'hi-IN')).toEqual([]);
  });

  it('does not infer a table number as an item quantity', () => {
    const result = parseVoiceOrder('table 4 cappuccino', products, 'en-IN');
    expect(result[0]?.quantity).toBe(1);
  });
});
