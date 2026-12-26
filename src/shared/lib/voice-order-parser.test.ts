import { describe, expect, it } from 'vitest';
import type { OperationalMenu } from '../contracts/operational-menu';
import { normalizeVoiceText, parseVoiceOrder } from './voice-order-parser';

const products = [
  {
    id: 'coffee-1', sku: 'CAPPUCCINO', name: 'Cappuccino', description: '',
    fulfilmentType: 'ReadyToServe', kind: 'Standard',
    category: { id: 'beverages', code: 'BEV', name: 'Beverages' },
    variants: [], modifierGroups: [],
    price: { amount: 180, currencyCode: 'INR' },
  },
  {
    id: 'fries-1', sku: 'FRENCH-FRIES', name: 'Classic French Fries', description: '',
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

  it('matches English item names and quantities', () => {
    const result = parseVoiceOrder('Add two cappuccinos and one french fries', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2],
      ['fries-1', 1],
    ]);
  });

  it('matches curated Malayalam item aliases and number words', () => {
    const result = parseVoiceOrder('രണ്ട് കാപ്പുച്ചിനോ, ഒരു ഫ്രഞ്ച് ഫ്രൈസ്', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2],
      ['fries-1', 1],
    ]);
  });

  it('uses one as the default quantity when no quantity is spoken', () => {
    const result = parseVoiceOrder('one veg burger and cold coffee', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['burger-1', 1],
      ['cold-1', 1],
    ]);
  });

  it('combines repeated mentions of the same item', () => {
    const result = parseVoiceOrder('two cappuccino and one cappuccino', products);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(3);
  });

  it('does not select products that are not in the active menu', () => {
    expect(parseVoiceOrder('two pizzas', products)).toEqual([]);
    expect(parseVoiceOrder('', products)).toEqual([]);
  });

  it('matches Tamil menu aliases and quantity words', () => {
    const result = parseVoiceOrder('இரண்டு கப்புச்சினோ மற்றும் ஒரு பிரெஞ்ச் ஃபிரைஸ்', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches Telugu menu aliases and quantity words', () => {
    const result = parseVoiceOrder('రెండు కాపుచినో మరియు ఒక ఫ్రెంచ్ ఫ్రైస్', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches Kannada menu aliases and quantity words', () => {
    const result = parseVoiceOrder('ಎರಡು ಕ್ಯಾಪುಚಿನೋ ಮತ್ತು ಒಂದು ಫ್ರೆಂಚ್ ಫ್ರೈಸ್', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches Hindi menu aliases and quantity words', () => {
    const result = parseVoiceOrder('दो कैपुचीनो और एक फ्रेंच फ्राइज', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches German menu aliases and quantity words', () => {
    const result = parseVoiceOrder('zwei Cappuccino und eine Pommes', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches French menu names and quantities', () => {
    const result = parseVoiceOrder('deux cappuccino et une frites', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches Spanish menu names and quantities', () => {
    const result = parseVoiceOrder('dos capuchino y una patatas fritas', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches Arabic menu names and quantities', () => {
    const result = parseVoiceOrder('اثنان كابتشينو و واحدة بطاطس مقلية', products);
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([
      ['coffee-1', 2], ['fries-1', 1],
    ]);
  });

  it('matches an organization-managed menu alias for a custom product and selected language', () => {
    const custom = [{
      ...products[0], id: 'custom-1', sku: 'MASALA-DOSA', name: 'Masala Dosa',
      voiceAliases: [{ languageCode: 'ml-IN', phrase: 'മസാല ദോശ' }],
    }] as unknown as OperationalMenu['products'];
    const result = parseVoiceOrder('രണ്ട് മസാല ദോശ', custom, 'ml-IN');
    expect(result.map(item => [item.product.id, item.quantity])).toEqual([['custom-1', 2]]);
  });

  it('does not use a menu alias belonging to another selected language', () => {
    const custom = [{
      ...products[0], id: 'custom-1', sku: 'MASALA-DOSA', name: 'Masala Dosa',
      voiceAliases: [{ languageCode: 'ml-IN', phrase: 'മസാല ദോശ' }],
    }] as unknown as OperationalMenu['products'];
    expect(parseVoiceOrder('മസാല ദോശ', custom, 'de-DE')).toEqual([]);
  });

  it('does not infer a table number as an item quantity', () => {
    const result = parseVoiceOrder('table 4 cappuccino', products);
    expect(result[0]?.quantity).toBe(1);
  });
});
