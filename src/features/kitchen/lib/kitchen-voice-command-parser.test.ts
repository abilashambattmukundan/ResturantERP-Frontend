import { describe, expect, it } from 'vitest';
import type { KitchenTicket } from '../services/kitchen-api';
import { normalizeKitchenVoiceText, parseKitchenVoiceCommand } from './kitchen-voice-command-parser';

const tickets: KitchenTicket[] = [
  {
    id: 'ticket-1', orderId: 'order-1', orderNumber: 'ORD-0101',
    productName: 'Cappuccino', quantity: 2, status: 'Queued',
    stationId: 'station-1', stationName: 'Beverage Station',
  },
  {
    id: 'ticket-2', orderId: 'order-2', orderNumber: 'ORD-0102',
    productName: 'Cappuccino', quantity: 1, status: 'Preparing',
    stationId: 'station-1', stationName: 'Beverage Station',
  },
  {
    id: 'ticket-3', orderId: 'order-3', orderNumber: 'ORD-0103',
    productName: 'Classic French Fries', quantity: 1, status: 'Preparing',
    stationId: 'station-2', stationName: 'Hot Kitchen',
  },
  {
    id: 'ticket-4', orderId: 'order-4', orderNumber: 'ORD-0104',
    productName: 'Garden Veg Burger', quantity: 1, status: 'Ready',
    stationId: 'station-2', stationName: 'Hot Kitchen',
  },
  {
    id: 'ticket-5', orderId: 'order-5', orderNumber: 'ORD-0105',
    productName: 'Brownie', quantity: 1, status: 'HandedOver',
    stationId: 'station-3', stationName: 'Dessert Station',
  },
] as KitchenTicket[];

describe('kitchen voice command parser', () => {
  it('preserves Malayalam combining marks during normalization', () => {
    expect(normalizeKitchenVoiceText('കാപ്പുച്ചിനോ റെഡി')).toBe('കാപ്പുച്ചിനോ റെഡി');
  });

  it('resolves a unique start-preparing command against the current queue', () => {
    const result = parseKitchenVoiceCommand('start cappuccino for order 101', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-1');
    expect(result.nextStatus).toBe('Preparing');
  });

  it('resolves a mark-ready command for the specified order', () => {
    const result = parseKitchenVoiceCommand('mark fries ready for order 103', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-3');
    expect(result.nextStatus).toBe('Ready');
  });

  it('resolves handover to service only from Ready', () => {
    const result = parseKitchenVoiceCommand('hand over burger for order 104', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-4');
    expect(result.nextStatus).toBe('HandedOver');
  });

  it('accepts curated Malayalam product and ready-status phrases', () => {
    const result = parseKitchenVoiceCommand('കാപ്പുച്ചിനോ റെഡി ഓർഡർ 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes Tamil ticket actions and product names', () => {
    const result = parseKitchenVoiceCommand('கப்புச்சினோ தயார் ஆர்டர் 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes Telugu ticket actions and product names', () => {
    const result = parseKitchenVoiceCommand('కాపుచినో సిద్ధంగా ఉంది ఆర్డర్ 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes Kannada ticket actions and product names', () => {
    const result = parseKitchenVoiceCommand('ಕ್ಯಾಪುಚಿನೋ ಸಿದ್ಧವಾಗಿದೆ ಆರ್ಡರ್ 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes Hindi ticket actions and product names', () => {
    const result = parseKitchenVoiceCommand('कैपुचीनो तैयार है ऑर्डर 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes German ticket actions and product names', () => {
    const result = parseKitchenVoiceCommand('Cappuccino fertig Bestellung 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes German delivery handover wording', () => {
    const result = parseKitchenVoiceCommand('Veggie Burger übergeben Bestellung 104', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-4');
    expect(result.nextStatus).toBe('HandedOver');
  });

  it('recognizes French Kitchen ready commands', () => {
    const result = parseKitchenVoiceCommand('Cappuccino prêt commande 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes Spanish Kitchen ready commands', () => {
    const result = parseKitchenVoiceCommand('capuchino listo pedido 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes Arabic Kitchen ready commands', () => {
    const result = parseKitchenVoiceCommand('كابتشينو جاهز طلب 102', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-2');
    expect(result.nextStatus).toBe('Ready');
  });

  it('recognizes French handover commands', () => {
    const result = parseKitchenVoiceCommand('burger remettre au serveur commande 104', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-4');
    expect(result.nextStatus).toBe('HandedOver');
  });

  it('requires an order number when the same item has multiple active tickets', () => {
    const result = parseKitchenVoiceCommand('start cappuccino', tickets);
    expect(result.type).toBe('ambiguous');
    if (result.type !== 'ambiguous') return;
    expect(result.candidates.map(ticket => ticket.id)).toEqual(['ticket-1', 'ticket-2']);
  });

  it('does not allow skipping the preparing stage', () => {
    const result = parseKitchenVoiceCommand('mark cappuccino ready for order 101', tickets);
    expect(result.type).toBe('invalid-transition');
  });

  it('does not expose handed-over tickets as valid update targets', () => {
    const result = parseKitchenVoiceCommand('hand over brownie for order 105', tickets);
    expect(result.type).toBe('not-found');
  });

  it('does not accept commands without an explicit status action', () => {
    const result = parseKitchenVoiceCommand('cappuccino order 101', tickets);
    expect(result.type).toBe('missing-action');
  });

  it('matches a custom menu alias supplied with the live Kitchen ticket', () => {
    const customTicket = { ...tickets[0], productName: 'Masala Dosa', voiceAliases: [
      { languageCode: 'ml-IN', phrase: 'മസാല ദോശ' },
    ] };
    const result = parseKitchenVoiceCommand('തയ്യാറാക്കുക മസാല ദോശ ഓർഡർ 101', [customTicket], 'ml-IN');
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.ticket.id).toBe('ticket-1');
    expect(result.nextStatus).toBe('Preparing');
  });

  it('maps delivery dispatch wording to the HandedOver stage', () => {
    const result = parseKitchenVoiceCommand('send burger to delivery for order 104', tickets);
    expect(result.type).toBe('matched');
    if (result.type !== 'matched') return;
    expect(result.nextStatus).toBe('HandedOver');
  });
});
