import React from 'react';
import { createRoot } from 'react-dom/client';
import { VoiceOrderAssistant } from '../src/shared/components/VoiceOrderAssistant';
import { KitchenVoiceCommandAssistant } from '../src/features/kitchen/components/KitchenVoiceCommandAssistant';
import type { OperationalMenu } from '../src/shared/contracts/operational-menu';
import type { KitchenTicket } from '../src/features/kitchen/services/kitchen-api';

type FakeSpeechResult = ArrayLike<{ transcript: string }>;
type FakeSpeechEvent = { resultIndex: number; results: ArrayLike<FakeSpeechResult> };
type FakeSpeechErrorEvent = { error: string };
type SpeechRecognitionAdapter = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: FakeSpeechEvent) => void) | null;
  onerror: ((event: FakeSpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
  emit(transcript: string): void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionAdapter;
  __lastSpeechRecognition?: SpeechRecognitionAdapter;
  __lastSpeechLanguage?: string;
  __emitLastSpeech?: (transcript: string) => void;
  __kitchenApplied?: number;
};

class FakeSpeechRecognition implements SpeechRecognitionAdapter {
  lang = 'en-IN';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onresult: ((event: FakeSpeechEvent) => void) | null = null;
  onerror: ((event: FakeSpeechErrorEvent) => void) | null = null;
  onend: (() => void) | null = null;

  start(): void {
    const target = window as SpeechWindow;
    target.__lastSpeechRecognition = this;
    target.__lastSpeechLanguage = this.lang;
  }

  stop(): void { this.onend?.(); }
  abort(): void { this.onend?.(); }

  emit(transcript: string): void {
    const result = Object.assign([{ transcript }], { isFinal: true });
    this.onresult?.({ resultIndex: 0, results: [result] });
    this.onend?.();
  }
}

const speechWindow = window as SpeechWindow;
speechWindow.SpeechRecognition = FakeSpeechRecognition;
speechWindow.__emitLastSpeech = transcript => speechWindow.__lastSpeechRecognition?.emit(transcript);
speechWindow.__kitchenApplied = 0;

const voiceAliases = [
  { languageCode: 'ml-IN', phrase: 'കാപ്പുച്ചിനോ' },
  { languageCode: 'ta-IN', phrase: 'கப்புச்சினோ' },
  { languageCode: 'te-IN', phrase: 'కాపుచినో' },
  { languageCode: 'kn-IN', phrase: 'ಕ್ಯಾಪುಚಿನೋ' },
  { languageCode: 'hi-IN', phrase: 'कैपुचीनो' },
  { languageCode: 'de-DE', phrase: 'Milchkaffee' },
  { languageCode: 'fr-FR', phrase: 'café cappuccino' },
  { languageCode: 'es-ES', phrase: 'capuchino' },
  { languageCode: 'ar-SA', phrase: 'كابتشينو' },
];

const menuProduct: OperationalMenu['products'][number] = {
  id: 'voice-product-1',
  sku: 'CAPPUCCINO',
  name: 'Cappuccino',
  description: 'Voice acceptance fixture',
  voiceAliases,
  fulfilmentType: 'KitchenPrepared',
  kind: 'Standard',
  category: { id: 'beverages', code: 'BEV', name: 'Beverages' },
  variants: [],
  modifierGroups: [],
};

const kitchenTicket: KitchenTicket = {
  id: 'voice-ticket-1',
  orderId: 'voice-order-1',
  orderNumber: 'ORD-0101',
  productName: 'Cappuccino',
  quantity: 2,
  status: 'Preparing',
  stationId: 'beverage-station',
  stationName: 'Beverage Station',
  voiceAliases,
};

function AcceptancePage() {
  return (
    <div>
      <VoiceOrderAssistant
        products={[menuProduct]}
        onAddToCart={() => true}
      />
      <KitchenVoiceCommandAssistant
        tickets={[kitchenTicket]}
        onApply={async () => {
          speechWindow.__kitchenApplied = (speechWindow.__kitchenApplied ?? 0) + 1;
        }}
      />
    </div>
  );
}

createRoot(document.getElementById('voice-test-root')!).render(<AcceptancePage />);
