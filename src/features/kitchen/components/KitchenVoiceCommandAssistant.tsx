import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { VOICE_LANGUAGES, type SupportedVoiceLanguage } from '../../../shared/lib/voice-languages';
import type { KitchenTicket } from '../services/kitchen-api';
import {
  parseKitchenVoiceCommand,
  type KitchenVoiceCommandResult,
} from '../lib/kitchen-voice-command-parser';

type SpeechResult = { transcript: string };
type SpeechRecognitionResult = ArrayLike<SpeechResult>;
type SpeechRecognitionEvent = { results: ArrayLike<SpeechRecognitionResult> };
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

export function KitchenVoiceCommandAssistant({
  tickets,
  onApply,
  disabled = false,
}: {
  tickets: KitchenTicket[];
  onApply: (ticket: KitchenTicket, status: string) => Promise<void>;
  disabled?: boolean;
}) {
  const [language, setLanguage] = useState<SupportedVoiceLanguage>('en-IN');
  const [listening, setListening] = useState(false);
  const [applying, setApplying] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [preview, setPreview] = useState<KitchenVoiceCommandResult | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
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
    setPreview(null);
    setError('');
    setMessage('');
  };

  const startListening = () => {
    if (!Recognition) {
      setError('Voice input is not supported in this browser. Use the latest Chrome or Edge, or update tickets with the buttons.');
      return;
    }
    if (tickets.length === 0) {
      setError('There are no active tickets to update.');
      return;
    }

    recognitionRef.current?.abort();
    setTranscript('');
    setPreview(null);
    setError('');
    setMessage('');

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
      setPreview(parseKitchenVoiceCommand(nextTranscript, tickets, language));
    };
    recognition.onerror = event => {
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone permission was denied. Allow microphone access in the browser and try again.',
        'no-speech': 'No speech was detected. Try again and speak near the microphone.',
        'audio-capture': 'No microphone was found. Connect a microphone or use the ticket buttons.',
        network: 'The browser speech service is unavailable. Check your connection and try again.',
        'service-not-allowed': 'Browser speech recognition is blocked by this device or browser policy.',
      };
      setError(messages[event.error] ?? 'Voice recognition stopped unexpectedly. You can retry or use the ticket buttons.');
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

  const confirmAction = async () => {
    // Re-resolve against the newest queue before mutation to avoid stale tickets.
    const latest = parseKitchenVoiceCommand(transcript, tickets, language);
    setPreview(latest);
    if (latest.type !== 'matched') {
      setMessage('');
      return;
    }

    setApplying(true);
    setError('');
    setMessage('');
    try {
      await onApply(latest.ticket, latest.nextStatus);
      setMessage('Updated order ' + latest.ticket.orderNumber + ' · ' + latest.ticket.productName + ' to ' + latest.nextStatus + '.');
      setTranscript('');
      setPreview(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The kitchen ticket could not be updated.');
    } finally {
      setApplying(false);
    }
  };

  const busy = disabled || applying;

  return (
    <section className="kitchen-voice-assistant" aria-label="Kitchen voice controls">
      <div className="kitchen-voice-heading">
        <div>
          <span className="kitchen-voice-kicker">HANDS-FREE KITCHEN CONTROL</span>
          <h2>Update ticket by voice</h2>
          <p>Speak an action and an item. Add the order number when the same item appears on multiple orders.</p>
        </div>
        <span className="kitchen-voice-badge"><Mic size={14} /> Voice control</span>
      </div>

      <div className="kitchen-voice-controls">
        <label>
          Speech language
          <select value={language} onChange={event => setLanguage(event.target.value as typeof language)} disabled={listening || busy}>
            {VOICE_LANGUAGES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <button
          type="button"
          className={listening ? 'kitchen-voice-recording' : 'kitchen-voice-start'}
          onClick={listening ? stopListening : startListening}
          disabled={busy || tickets.length === 0}
          aria-pressed={listening}
        >
          {listening ? <><MicOff size={17} /> Stop listening</> : <><Mic size={17} /> Start speaking</>}
        </button>
        {(transcript || preview || error || message) && (
          <button type="button" className="kitchen-voice-clear" onClick={clear} disabled={listening || applying}>
            <RotateCcw size={15} /> Clear
          </button>
        )}
      </div>

      {listening && <p className="kitchen-voice-listening" role="status">Listening… say the action, item and (when needed) order number.</p>}
      <p className="kitchen-voice-safety">Recognition availability depends on the browser and its speech service for the selected language.</p>
      {error && <p className="kitchen-voice-error" role="alert">{error}</p>}
      {message && <p className="kitchen-voice-success" role="status">{message}</p>}

      {transcript && (
        <div className="kitchen-voice-transcript">
          <span>Heard</span>
          <p lang={language}>{transcript}</p>
        </div>
      )}

      {preview?.type === 'matched' && (
        <div className="kitchen-voice-preview">
          <div className="kitchen-voice-preview-title"><CheckCircle2 size={18} /><strong>Confirm ticket update</strong></div>
          <div className="kitchen-voice-ticket">
            <div><span>ORDER</span><strong>{preview.ticket.orderNumber}</strong></div>
            <div><span>ITEM</span><strong>{preview.ticket.productName}</strong></div>
            <div><span>QUANTITY</span><strong>× {preview.ticket.quantity ?? 1}</strong></div>
            <div><span>STATION</span><strong>{preview.ticket.stationName || 'Unassigned'}</strong></div>
          </div>
          <p>Current status: <b>{preview.ticket.status}</b> → New status: <b>{preview.nextStatus}</b></p>
          <button type="button" className="kitchen-voice-confirm" onClick={confirmAction} disabled={busy || listening}>
            {applying ? 'Updating ticket…' : 'Confirm · ' + preview.actionLabel}
          </button>
        </div>
      )}

      {preview?.type === 'ambiguous' && (
        <div className="kitchen-voice-warning" role="alert">
          <AlertTriangle size={17} />
          <div><strong>More than one ticket matched</strong><p>{preview.message}</p>
            <ul>{preview.candidates.slice(0, 4).map(ticket => <li key={ticket.id}>Order {ticket.orderNumber} · {ticket.productName} · {ticket.status}</li>)}</ul>
          </div>
        </div>
      )}
      {(preview?.type === 'not-found' || preview?.type === 'missing-action' || preview?.type === 'invalid-transition') && (
        <p className="kitchen-voice-hint" role="status">{preview.message}</p>
      )}

      <div className="kitchen-voice-examples">
        <span>Try:</span>
        <small>“Start cappuccino for order 102”</small>
        <small>“Mark fries ready for order 101”</small>
        <small>“Hand over burger for order 103”</small>
        <small>Use the same command format in the selected language.</small>
      </div>
      <p className="kitchen-voice-safety">Voice commands prepare a proposed ticket change only. The kitchen staff must confirm before the server updates the ticket. The backend still enforces status transitions and branch permissions.</p>
    </section>
  );
}
