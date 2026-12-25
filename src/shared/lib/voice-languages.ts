export const VOICE_LANGUAGES = [
  { value: 'en-IN', label: 'English (India)' },
  { value: 'ml-IN', label: 'Malayalam' },
  { value: 'ta-IN', label: 'Tamil' },
  { value: 'te-IN', label: 'Telugu' },
  { value: 'kn-IN', label: 'Kannada' },
  { value: 'hi-IN', label: 'Hindi' },
  { value: 'de-DE', label: 'German (Germany)' },
] as const;

export type SupportedVoiceLanguage = (typeof VOICE_LANGUAGES)[number]['value'];
