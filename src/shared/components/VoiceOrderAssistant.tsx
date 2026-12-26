import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { OperationalMenu } from '../contracts/operational-menu';
import { parseVoiceOrder, type VoiceOrderSelection } from '../lib/voice-order-parser';
import { VOICE_LANGUAGES, type SupportedVoiceLanguage } from '../lib/voice-languages';

type MenuProduct = OperationalMenu['products'][number];
type SpeechResult = { transcript: string };
type SpeechRecognitionResult = ArrayLike<SpeechResult> & { isFinal: boolean };
type SpeechRecognitionEvent = { resultIndex: number; results: ArrayLike<SpeechRecognitionResult> };
type SpeechRecognitionErrorEvent = { error: string };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

export function VoiceOrderAssistant({
  products,
  onAddToCart,
  disabled = false,
}: {
  products: MenuProduct[];
  onAddToCart: (selections: VoiceOrderSelection[]) => boolean;
  disabled?: boolean;
}) {
  const [language, setLanguage] = useState<SupportedVoiceLanguage>('en-IN');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [selections, setSelections] = useState<VoiceOrderSelection[]>([]);
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const Recognition = typeof window === 'undefined'
    ? undefined
    : (window as SpeechWindow).SpeechRecognition ??
      (window as SpeechWindow).webkitSpeechRecognition;

  useEffect(() => () => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
  }, []);

  const clear = () => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setListening(false);
    setTranscript('');
    setSelections([]);
    setError('');
  };

  const startListening = () => {
    if (!Recognition) {
      setError('Voice input is not supported in this browser. Use the latest Chrome or Edge, or select items manually.');
      return;
    }
    if (products.length === 0) {
      setError('The branch menu is empty. Refresh the menu before using voice ordering.');
      return;
    }

    recognitionRef.current?.abort();
    setTranscript('');
    setSelections([]);
    setError('');

    const recognition = new Recognition();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;
    recognition.onresult = event => {
      const parts: string[] = [];
      for (let index = 0; index < event.results.length; index += 1) {
        parts.push(event.results[index][0]?.transcript ?? '');
      }
      const nextTranscript = parts.join(' ').trim();
      setTranscript(nextTranscript);
      setSelections(parseVoiceOrder(nextTranscript, products, language));
    };
    recognition.onerror = event => {
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone permission was denied. Allow microphone access in the browser and try again.',
        'no-speech': 'No speech was detected. Try again and speak near the microphone.',
        'audio-capture': 'No microphone was found. Connect a microphone or use manual item selection.',
        network: 'The browser speech service is unavailable. Check your connection and try again.',
        'service-not-allowed': 'Browser speech recognition is blocked by this device or browser policy.',
      };
      setError(messages[event.error] ?? 'Voice recognition stopped unexpectedly. You can retry or add items manually.');
    };
    recognition.onend = () => {
      setListening(false);
      if (recognitionRef.current === recognition) recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setError('The microphone could not start. Check browser permission and try again.');
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const updateQuantity = (productId: string, quantity: number) => {
    setSelections(current => current.map(item => item.product.id === productId
      ? { ...item, quantity: Math.max(1, Math.min(99, quantity || 1)) }
      : item));
  };

  const addReviewedItems = () => {
    if (onAddToCart(selections)) {
      setTranscript('');
      setSelections([]);
      setError('');
    }
  };

  return (
    <section className="voice-order-assistant" aria-label="Voice order assistant">
      <div className="voice-order-heading">
        <div>
          <span className="voice-order-kicker">HANDS-FREE ORDER ENTRY</span>
          <h2>Speak the order</h2>
          <p>Choose your speaking language, say the menu item names and quantities, then review the recognized items before adding them to the cart.</p>
        </div>
        <span className="voice-order-badge"><Mic size={14} /> Voice</span>
      </div>

      <div className="voice-order-controls">
        <label className="voice-order-language">
          Speech language
          <select value={language} onChange={event => setLanguage(event.target.value as typeof language)} disabled={listening}>
            {VOICE_LANGUAGES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <button
          type="button"
          className={listening ? 'voice-order-recording' : 'voice-order-start'}
          onClick={listening ? stopListening : startListening}
          disabled={disabled || products.length === 0}
          aria-pressed={listening}
        >
          {listening ? <><MicOff size={17} /> Stop listening</> : <><Mic size={17} /> Start speaking</>}
        </button>
        {(transcript || selections.length > 0 || error) && (
          <button type="button" className="voice-order-clear" onClick={clear} disabled={listening}>
            <RotateCcw size={15} /> Clear
          </button>
        )}
      </div>

      {listening && <p className="voice-order-listening" role="status">Listening… speak clearly, then pause to finish.</p>}
      <small className="voice-order-safety">Recognition availability depends on the browser and its speech service for the selected language.</small>
      {error && <p className="voice-order-error" role="alert">{error}</p>}
      {transcript && (
        <div className="voice-order-transcript">
          <span>Heard</span>
          <p lang={language}>{transcript}</p>
        </div>
      )}

      {transcript && selections.length === 0 && !listening && (
        <p className="voice-order-hint">No menu items matched that phrase. Try “two cappuccinos and one fries” or “രണ്ട് കാപ്പുച്ചിനോ”.</p>
      )}

      {selections.length > 0 && (
        <div className="voice-order-review">
          <div className="voice-order-review-heading">
            <div><strong>Review recognized items</strong><small>Check quantities before adding them to the current order.</small></div>
            <span>{selections.length} item{selections.length === 1 ? '' : 's'}</span>
          </div>
          <div className="voice-order-review-list">
            {selections.map(item => (
              <div className="voice-order-review-line" key={item.product.id}>
                <div><strong>{item.product.name}</strong><small>{item.product.category.name}</small></div>
                <label>
                  Qty
                  <input
                    aria-label={'Quantity for ' + item.product.name}
                    type="number"
                    min="1"
                    max="99"
                    step="1"
                    value={item.quantity}
                    onChange={event => updateQuantity(item.product.id, Number(event.target.value))}
                  />
                </label>
                <button type="button" aria-label={'Remove ' + item.product.name} onClick={() =>
                  setSelections(current => current.filter(value => value.product.id !== item.product.id))
                }><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="voice-order-add"
            disabled={disabled || listening || selections.length === 0}
            onClick={addReviewedItems}
          >
            <Plus size={17} /> Add reviewed items to order
          </button>
        </div>
      )}

      <p className="voice-order-safety">Voice recognition only prepares a draft. It does not create an order, send kitchen tickets, or take payment.</p>
    </section>
  );
}
