import type { ThemePreference, ToneMode } from './types';

const THEME_KEY = 'amistudy-color-scheme';
const MODE_KEY = 'amistudy-tone-v2';
const CLICKS_KEY = 'amistudy-pad-clicks-v2';
const BEST_SCORE_KEY = 'amistudy-best-quiz-v2';

export function loadToneMode(): ToneMode {
  try {
    const v = localStorage.getItem(MODE_KEY);
    if (v === 'normal' || v === 'tone' || v === 'tone2') return v;
  } catch {
    // ignore
  }
  return 'normal';
}

export function persistToneMode(mode: ToneMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // ignore
  }
}

export function loadThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    // ignore
  }
  return 'system';
}

export function applyThemePreference(pref: ThemePreference): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) meta.content = pref === 'system' ? 'light dark' : pref;
  try {
    if (pref === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    // ignore
  }
}

export function loadPadClicks(): Record<string, number> {
  try {
    const raw = localStorage.getItem(CLICKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function persistPadClicks(clicks: Record<string, number>): void {
  try {
    localStorage.setItem(CLICKS_KEY, JSON.stringify(clicks));
  } catch {
    // ignore
  }
}

export function loadBestScore(): number | null {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function persistBestScore(score: number): void {
  try {
    const prev = loadBestScore();
    if (prev === null || score > prev) {
      localStorage.setItem(BEST_SCORE_KEY, String(score));
    }
  } catch {
    // ignore
  }
}
