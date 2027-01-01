export type ToneMode = 'normal' | 'tone' | 'tone2';

export type TokenRole = 'dict' | 'pinyin' | 'ascii' | 'punct';

export interface AlignedToken {
  id: string;
  sourceIndex: number;
  targetIndex: number;
  zh: string;
  target: string;
  pinyin: string;
  styledPinyin: string;
  role: TokenRole;
  sourceLabel: string;
  funHint: string;
  isPunct: boolean;
}

export interface TranslationResult {
  zh: string;
  translated: string;
  mode: ToneMode;
  sourceTokens: AlignedToken[];
  targetTokens: AlignedToken[];
}

export type SoundPadCategory = 'all' | 'greet' | 'vibe' | 'social' | 'lore';

export type PadColorKey =
  | 'yellow'
  | 'pink'
  | 'mint'
  | 'sky'
  | 'orange'
  | 'lilac'
  | 'coral';

export interface SoundPadItem {
  id: string;
  zh: string;
  emoji: string;
  particles: string[];
  category: Exclude<SoundPadCategory, 'all'>;
  color: PadColorKey;
  quips: string;
  synthFlavor: 'pop' | 'boing' | 'bling' | 'chirp' | 'zap';
}

export interface BlindBoxItem {
  zh: string;
  tag: string;
  emoji: string;
  quip: string;
}

export interface QuizQuestion {
  id: string;
  badge: string;
  prompt: string;
  highlight?: string;
  highlightSpeakable?: { text: string; isChinese: boolean };
  options: Array<{ label: string; sub?: string; isCorrect: boolean }>;
  praise: string;
  roast: string;
  explain: string;
}

export interface CertRank {
  minScore: number;
  level: string;
  title: string;
  stamp: string;
  comment: string;
  badgeColor: string;
}

export interface SecretPayload {
  zh: string;
  from: string;
  mode: ToneMode;
}

export type ThemePreference = 'system' | 'light' | 'dark';
