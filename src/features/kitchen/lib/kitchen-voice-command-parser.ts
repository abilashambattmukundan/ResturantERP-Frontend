import type { KitchenTicket } from '../services/kitchen-api';

export type KitchenNextStatus = 'Preparing' | 'Ready' | 'HandedOver';

export type KitchenVoiceCommandResult =
  | { type: 'matched'; ticket: KitchenTicket; nextStatus: KitchenNextStatus; actionLabel: string }
  | { type: 'ambiguous'; message: string; candidates: KitchenTicket[] }
  | { type: 'not-found'; message: string }
  | { type: 'missing-action'; message: string }
  | { type: 'invalid-transition'; ticket: KitchenTicket; message: string };

type ActionIntent = { status: KitchenNextStatus; label: string };

const MALAYALAM_PRODUCT_ALIASES: Array<{ key: string; aliases: string[] }> = [
  { key: 'espresso', aliases: ['എസ്പ്രസ്സോ', 'എസ്പ്രെസോ'] },
  { key: 'cappuccino', aliases: ['കാപ്പുച്ചിനോ', 'കപ്പുച്ചിനോ'] },
  { key: 'cold coffee', aliases: ['കോൾഡ് കോഫി', 'തണുത്ത കാപ്പി'] },
  { key: 'burger', aliases: ['വെജ് ബർഗർ', 'വെജിറ്റബിൾ ബർഗർ', 'ബർഗർ'] },
  { key: 'pasta', aliases: ['പാസ്ത', 'പാസ്താ'] },
  { key: 'fries', aliases: ['ഫ്രഞ്ച് ഫ്രൈസ്', 'ഫ്രൈസ്'] },
  { key: 'brownie', aliases: ['ബ്രൗണി', 'ചോക്ലേറ്റ് ബ്രൗണി'] },
  { key: 'lime soda', aliases: ['ലൈം സോഡ', 'നാരങ്ങ സോഡ', 'ഫ്രഷ് ലൈം സോഡ'] },
];

export function normalizeKitchenVoiceText(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function includesPhrase(text: string, phrase: string): boolean {
  const paddedText = ' ' + text + ' ';
  return paddedText.includes(' ' + phrase + ' ');
}

function actionFromTranscript(text: string): ActionIntent | null {
  const handover = [
    'hand over', 'handed over', 'hand it over', 'dispatch', 'deliver',
    'delivery', 'send out', 'give to waiter', 'send to waiter',
    'കൈമാറുക', 'കൈമാറി', 'ഡെലിവറി നൽകി', 'ഡെലിവറിക്ക് അയക്കുക', 'വെയിറ്റർക്ക് നൽകുക',
  ];
  if (handover.some(phrase => includesPhrase(text, normalizeKitchenVoiceText(phrase)))) {
    return { status: 'HandedOver', label: 'Hand over to service' };
  }

  const ready = [
    'mark ready', 'set ready', 'as ready', 'ready', 'finished', 'finish',
    'done', 'completed', 'റെഡി', 'തയ്യാറായി', 'പൂർത്തിയായി', 'കഴിഞ്ഞു',
  ];
  if (ready.some(phrase => includesPhrase(text, normalizeKitchenVoiceText(phrase)))) {
    return { status: 'Ready', label: 'Mark ready' };
  }

  const preparing = [
    'start', 'begin', 'prepare', 'preparing', 'cook', 'cooking',
    'start preparing', 'തുടങ്ങുക', 'തുടങ്ങൂ', 'ആരംഭിക്കുക', 'പാചകം തുടങ്ങുക',
  ];
  if (preparing.some(phrase => includesPhrase(text, normalizeKitchenVoiceText(phrase)))) {
    return { status: 'Preparing', label: 'Start preparing' };
  }

  return null;
}

function productAliases(productName: string): string[] {
  const name = normalizeKitchenVoiceText(productName);
  const aliases = new Set<string>([name]);
  const words = name.split(' ').filter(Boolean);
  for (const word of words) {
    if (word.length >= 3) aliases.add(word);
  }

  for (const entry of MALAYALAM_PRODUCT_ALIASES) {
    if (name.includes(entry.key)) {
      for (const alias of entry.aliases) aliases.add(normalizeKitchenVoiceText(alias));
    }
  }

  return [...aliases].filter(Boolean).sort((left, right) => right.length - left.length);
}

function findTicketMatches(text: string, tickets: KitchenTicket[]): KitchenTicket[] {
  return tickets.filter(ticket => {
    const productName = ticket.productName?.trim();
    if (!productName) return false;
    return productAliases(productName).some(alias => includesPhrase(text, alias));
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
 * The resolver never chooses between duplicate product tickets without an
 * order reference, and it never bypasses the backend's sequential transitions.
 */
export function parseKitchenVoiceCommand(
  transcript: string,
  tickets: KitchenTicket[],
): KitchenVoiceCommandResult {
  const text = normalizeKitchenVoiceText(transcript);
  if (!text) return { type: 'not-found', message: 'No speech was recognized. Try again.' };

  const action = actionFromTranscript(text);
  if (!action) {
    return {
      type: 'missing-action',
      message: 'Say an action such as “start”, “mark ready”, or “hand over”.',
    };
  }

  const activeTickets = tickets.filter(isActionableStatus);
  const spokenOrderDigits = transcriptOrderDigits(text);
  let matches = findTicketMatches(text, activeTickets);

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
      message: 'More than one active ticket matches. Say the order number as well, for example “mark cappuccino ready for order 102”.',
      candidates: matches,
    };
  }

  const ticket = matches[0];
  if (!canMove(ticket, action.status)) {
    return { type: 'invalid-transition', ticket, message: statusMismatchMessage(ticket, action) };
  }

  return { type: 'matched', ticket, nextStatus: action.status, actionLabel: action.label };
}
