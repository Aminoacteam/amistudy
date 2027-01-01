import { AUDIO_CLIP_MAP, PROPER_NOUN_CLIPS } from '../data/audioManifest';
import { PINYIN_ATLAS_OFFSETS, PINYIN_ATLAS_URL } from '../data/pinyinAtlas';
import { translateToAminoac } from './translator';
import type { ToneMode } from './types';

let audioCtx: AudioContext | null = null;
let activePlayToken = 0;
let activeSources: AudioBufferSourceNode[] = [];
let activeHtmlAudio: HTMLAudioElement | null = null;

// In-memory decoded AudioBuffer caches (zero re-fetch on repeated clicks)
const clipBufferCache = new Map<string, Promise<AudioBuffer | null>>();
let atlasPromise: Promise<DecodedAtlas | null> | null = null;

interface DecodedAtlas {
  buffer: AudioBuffer;
  // Sample-exact [startSec, durationSec] after client-side PCM silence trimming
  // (immune to cross-browser MP3 encoder delay differences!)
  slices: Map<string, [number, number]>;
}

type PlayItem =
  | { kind: 'clip'; url: string }
  | { kind: 'syl'; py: string }
  | { kind: 'pause'; sec: number };

const VALID_PINYIN_SET = new Set(Object.keys(PINYIN_ATLAS_OFFSETS));
const MAX_PINYIN_LEN = Math.max(...Object.keys(PINYIN_ATLAS_OFFSETS).map((k) => k.length));

function getBaseUrl(): string {
  const env = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
  const base = env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

function resolveAssetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  return `${getBaseUrl()}${clean}`;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function playArcadeSound(
  kind: 'pop' | 'boing' | 'bling' | 'chirp' | 'zap' | 'correct' | 'wrong' | 'fanfare',
  volumeScale = 1.0
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const v = (base: number) => Math.max(0.002, base * volumeScale);

    switch (kind) {
      case 'pop': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.065);
        gain.gain.setValueAtTime(v(0.1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }
      case 'boing': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(490, now + 0.11);
        osc.frequency.exponentialRampToValueAtTime(310, now + 0.18);
        gain.gain.setValueAtTime(v(0.11), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.21);
        break;
      }
      case 'bling': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.setValueAtTime(990, now + 0.05);
        gain.gain.setValueAtTime(v(0.085), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
        break;
      }
      case 'chirp': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.07);
        gain.gain.setValueAtTime(v(0.045), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }
      case 'zap': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.11);
        gain.gain.setValueAtTime(v(0.055), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }
      case 'correct': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(v(0.11), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.29);
        break;
      }
      case 'wrong': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(155, now + 0.18);
        gain.gain.setValueAtTime(v(0.07), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
        break;
      }
      case 'fanfare': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.connect(g);
          g.connect(ctx.destination);
          const start = now + idx * 0.085;
          o.frequency.setValueAtTime(freq, start);
          g.gain.setValueAtTime(v(0.1), start);
          g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
          o.start(start);
          o.stop(start + 0.23);
        });
        osc.disconnect();
        gain.disconnect();
        break;
      }
    }
  } catch {
    // Ignore autoplay restrictions
  }
}

export function stopSpeech(): void {
  activePlayToken++;
  for (const src of activeSources) {
    try {
      src.stop();
      src.disconnect();
    } catch {
      // already stopped
    }
  }
  activeSources = [];
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeHtmlAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

// ---------------------------------------------------------------------------
// Text normalization, Mandarin pinyin segmentation & Chinese-phonology fallback
// ---------------------------------------------------------------------------

function normalizePinyinSyllable(raw: string): string {
  const nfc = raw.normalize('NFC').toLowerCase();
  const preservedV = nfc.replace(/[ǖǘǚǜü]/g, 'v');
  return preservedV
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
}

function stripToneAndPunct(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[ǖǘǚǜü]/gi, 'v')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[1-5]/g, '')
    .replace(/[，。！？、；：,.!?;:（）()[\]【】《》「」『』“”"'‘’]+$/g, '')
    .trim();
}

/**
 * Segment a concatenated forward Mandarin pinyin string (e.g. "woyao", "gongheguo")
 * into valid Mandarin syllables present in PINYIN_ATLAS_OFFSETS via DP longest-match.
 * Returns null if the string cannot be cleanly covered by Mandarin syllables.
 */
export function segmentMandarinPinyin(pinyinWord: string): string[] | null {
  const s = normalizePinyinSyllable(pinyinWord);
  if (!s) return null;
  const n = s.length;
  // dp[i] = fewest syllables covering s[0..i], prev[i] = previous index
  const dp = new Array<number>(n + 1).fill(Infinity);
  const prev = new Array<number>(n + 1).fill(-1);
  dp[0] = 0;

  for (let i = 0; i < n; i++) {
    if (dp[i] === Infinity) continue;
    const maxEnd = Math.min(n, i + MAX_PINYIN_LEN);
    for (let j = maxEnd; j > i; j--) {
      const sub = s.slice(i, j);
      if (VALID_PINYIN_SET.has(sub)) {
        const cand = dp[i] + 1;
        // Prefer fewer syllables (longer matches)
        if (cand < dp[j]) {
          dp[j] = cand;
          prev[j] = i;
        }
      }
    }
  }

  if (dp[n] === Infinity) return null;
  const out: string[] = [];
  let cur = n;
  while (cur > 0) {
    const p = prev[cur];
    out.push(s.slice(p, cur));
    cur = p;
  }
  out.reverse();
  return out;
}

/**
 * Resolve exact static pre-generated clip URL if the phrase matches one of our
 * 38 studio reversed-Mandarin / proper-noun clips.
 */
export function resolveStaticClipPath(
  aminoacText: string,
  sourceZh?: string
): string | null {
  const candidates: string[] = [];
  if (sourceZh) {
    const z = sourceZh.trim();
    if (z) {
      candidates.push(z);
      const zNoPunct = z.replace(/[，。！？、；：,.!?;:]+$/g, '').trim();
      if (zNoPunct && zNoPunct !== z) candidates.push(zNoPunct);
    }
  }
  const amTrim = aminoacText.trim();
  if (amTrim) {
    candidates.push(amTrim);
    const amClean = stripToneAndPunct(amTrim);
    if (amClean) {
      candidates.push(amClean);
      candidates.push(amClean.toLowerCase());
    }
  }

  for (const key of candidates) {
    if (key in AUDIO_CLIP_MAP) return AUDIO_CLIP_MAP[key];
  }
  return null;
}

/**
 * Build a pure-static Web Audio playback plan (`PlayItem[]`) for ANY Chinese or
 * Aminoac text — mixing studio proper-noun clips (`Aminoac` with Chinese c=ts,
 * `Bukinh`, `Hakimi`, `Nob Bang`) with reversed Mandarin syllables from `pinyin-atlas.mp3`.
 */
export function buildAudioPlan(
  aminoacText: string,
  sourceZh?: string
): PlayItem[] {
  const exactClip = resolveStaticClipPath(aminoacText, sourceZh);
  if (exactClip) {
    return [{ kind: 'clip', url: exactClip }];
  }

  const items: PlayItem[] = [];

  const pushAminoacPhrase = (phrase: string) => {
    const lowerWhole = stripToneAndPunct(phrase).toLowerCase();
    if (lowerWhole in PROPER_NOUN_CLIPS) {
      items.push({ kind: 'clip', url: PROPER_NOUN_CLIPS[lowerWhole] });
      return;
    }

    // Handle multi-word phrases (including "Nob Bang" and "Ougehgnog Gnabnail Aminoac")
    const normalized = phrase
      .replace(/\bNob\s+Bang\b/gi, '__NOB_BANG__')
      .trim();
    const parts = normalized.split(/(\s+|[，,。\.！!？?；;：:、]+)/).filter(Boolean);

    for (const part of parts) {
      if (/^\s+$/.test(part)) continue;
      if (/^[，,、；;：:]+$/.test(part)) {
        items.push({ kind: 'pause', sec: 0.14 });
        continue;
      }
      if (/^[。\.！!？?]+$/.test(part)) {
        items.push({ kind: 'pause', sec: 0.22 });
        continue;
      }
      if (part === '__NOB_BANG__') {
        items.push({ kind: 'clip', url: PROPER_NOUN_CLIPS['nob bang'] });
        continue;
      }

      const clean = stripToneAndPunct(part);
      const lower = clean.toLowerCase();
      if (!lower) continue;

      if (lower in PROPER_NOUN_CLIPS) {
        items.push({ kind: 'clip', url: PROPER_NOUN_CLIPS[lower] });
        continue;
      }
      if (clean in AUDIO_CLIP_MAP) {
        items.push({ kind: 'clip', url: AUDIO_CLIP_MAP[clean] });
        continue;
      }

      // Reverse the Aminoac word back into forward Mandarin pinyin, segment, then
      // play each reversed syllable in reversed order (matching exact reversed Chinese audio!)
      const forwardPinyin = Array.from(lower).reverse().join('');
      const syls = segmentMandarinPinyin(forwardPinyin);
      if (syls && syls.length > 0) {
        for (let i = syls.length - 1; i >= 0; i--) {
          items.push({ kind: 'syl', py: syls[i] });
        }
      }
    }
  };

  if (sourceZh && /[\u4e00-\u9fff]/.test(sourceZh)) {
    const tr = translateToAminoac(sourceZh, 'normal');
    for (const tok of tr.targetTokens) {
      if (tok.isPunct) {
        if (/[，,、；;：:]/.test(tok.zh)) items.push({ kind: 'pause', sec: 0.14 });
        else if (/[。\.！!？?]/.test(tok.zh)) items.push({ kind: 'pause', sec: 0.22 });
        continue;
      }

      const targetLower = stripToneAndPunct(tok.target).toLowerCase();
      if (targetLower in PROPER_NOUN_CLIPS) {
        items.push({ kind: 'clip', url: PROPER_NOUN_CLIPS[targetLower] });
        continue;
      }

      if (tok.role === 'dict') {
        // Multi-word or single-word official dictionary entry (e.g. "Ougehgnog Gnabnail Aminoac")
        const beforeLen = items.length;
        pushAminoacPhrase(tok.target);
        // If dict entry is a non-reversed proper noun without dedicated clip (e.g. "Apei"),
        // fall back to reversed syllables of its Chinese reading if available
        if (items.length === beforeLen && tok.pinyin) {
          const syls = tok.pinyin
            .split(/\s+/)
            .map(normalizePinyinSyllable)
            .filter((s) => VALID_PINYIN_SET.has(s));
          for (let i = syls.length - 1; i >= 0; i--) {
            items.push({ kind: 'syl', py: syls[i] });
          }
        }
        continue;
      }

      if (tok.role === 'pinyin' && tok.pinyin) {
        const syls = tok.pinyin
          .split(/\s+/)
          .map(normalizePinyinSyllable)
          .filter((s) => VALID_PINYIN_SET.has(s));
        // Play syllables in reversed order, each waveform-reversed!
        for (let i = syls.length - 1; i >= 0; i--) {
          items.push({ kind: 'syl', py: syls[i] });
        }
        continue;
      }

      // ASCII token inside Chinese sentence: try Aminoac parse
      pushAminoacPhrase(tok.target);
    }
  } else {
    pushAminoacPhrase(aminoacText);
  }

  return items;
}

/**
 * Pure Chinese-phonology text fallback (used ONLY if Web Audio fails or input
 * contains no Mandarin/Aminoac syllables at all — NEVER sends English-mangled
 * Aminoac gibberish to en-US TTS).
 * Note: Chinese pinyin 'c' = ts [tsʰ] (阿米诺阿茨), NEVER 'k' and NEVER 'sh'.
 */
export function adaptAminoacForSpeech(text: string, mode: ToneMode = 'normal'): string {
  let s = mode === 'tone2' ? text.replace(/[1-5]/g, '') : text;
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  return s
    .replace(/\bAminoacish\b/gi, '阿米诺阿茨希')
    .replace(/\bAminoac\b/gi, '阿米诺阿茨')
    .replace(/\bBukinh\b/gi, '布津')
    .replace(/\bHaimgim\b/gi, '海姆金')
    .replace(/\bHakimi\b/gi, '哈基米')
    .replace(/\bNob\s+Bang\b/gi, '诺镑')
    .replace(/\bGinjUh\b/gi, '金朱')
    .replace(/\bIbash\b/gi, '伊巴什')
    .replace(/\bOahin\b/gi, '哇欣')
    .replace(/\bXeixei\b/gi, '些些')
    .replace(/\bEijihs\b/gi, '诶及诗');
}

// ---------------------------------------------------------------------------
// Static MP3 & Pinyin Atlas Loader (cached in memory, cross-browser exact)
// ---------------------------------------------------------------------------

async function fetchDecodeAudio(
  ctx: AudioContext,
  relPath: string
): Promise<AudioBuffer | null> {
  const existing = clipBufferCache.get(relPath);
  if (existing) return existing;

  const task = (async () => {
    try {
      const res = await fetch(resolveAssetUrl(relPath));
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      clipBufferCache.delete(relPath);
      return null;
    }
  })();

  clipBufferCache.set(relPath, task);
  return task;
}

async function loadPinyinAtlas(ctx: AudioContext): Promise<DecodedAtlas | null> {
  if (atlasPromise) return atlasPromise;

  atlasPromise = (async () => {
    try {
      const res = await fetch(resolveAssetUrl(PINYIN_ATLAS_URL));
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buffer = await ctx.decodeAudioData(arr);

      // Compute sample-exact slice bounds in PCM once (eliminates MP3 encoder-delay drift!)
      const pcm = buffer.getChannelData(0);
      const sr = buffer.sampleRate;
      const totalSamples = pcm.length;
      const slices = new Map<string, [number, number]>();
      const threshold = 0.008;
      const padSamples = Math.floor(0.006 * sr); // 6ms guard preserves unvoiced c/s/sh/x/q/t/p/k

      for (const [py, [nominalStart, nominalDur]] of Object.entries(PINYIN_ATLAS_OFFSETS)) {
        // Search within [nominalStart - 25ms, nominalStart + nominalDur + 65ms]
        const winStart = Math.max(0, Math.floor((nominalStart - 0.025) * sr));
        const winEnd = Math.min(totalSamples - 1, Math.floor((nominalStart + nominalDur + 0.065) * sr));

        let first = winStart;
        while (first < winEnd && Math.abs(pcm[first]) < threshold) first++;
        let last = winEnd;
        while (last > first && Math.abs(pcm[last]) < threshold) last--;

        if (last <= first) {
          slices.set(py, [nominalStart, nominalDur]);
        } else {
          const trimStart = Math.max(0, first - padSamples) / sr;
          const trimEnd = Math.min(totalSamples, last + padSamples) / sr;
          slices.set(py, [trimStart, Math.max(0.05, trimEnd - trimStart)]);
        }
      }

      return { buffer, slices };
    } catch {
      atlasPromise = null;
      return null;
    }
  })();

  return atlasPromise;
}

// ---------------------------------------------------------------------------
// Public Speech APIs
// ---------------------------------------------------------------------------

function speakChineseFallback(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  const utter = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const zhVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('zh-cn')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
  if (zhVoice) {
    utter.voice = zhVoice;
    utter.lang = zhVoice.lang;
  } else {
    utter.lang = 'zh-CN';
  }
  utter.rate = 1.0;
  window.speechSynthesis.speak(utter);
}

/**
 * Play authentic reversed Mandarin Aminoac audio:
 * 1. Exact static studio clip (38 built-in Soundboard / Blind Box / Quiz / Proper Noun MP3s)
 * 2. Real-time client-side reversed Mandarin synthesizer via static 411-syllable `pinyin-atlas.mp3`
 *    + studio proper-noun clips (works for ANY custom Chinese or Aminoac sentence, 100% static!)
 * 3. Chinese `zh-CN` SpeechSynthesis fallback (ONLY if input is non-Chinese/non-Aminoac text)
 */
export function speakAminoac(
  aminoacText: string,
  mode: ToneMode = 'normal',
  playbackRate = 1.0,
  sourceZh?: string
): void {
  if (typeof window === 'undefined' || (!aminoacText.trim() && !sourceZh?.trim())) {
    return;
  }

  stopSpeech();
  const token = activePlayToken;
  const plan = buildAudioPlan(aminoacText, sourceZh);

  if (plan.length === 0) {
    speakChineseFallback(adaptAminoacForSpeech(aminoacText, mode));
    return;
  }

  const ctx = getCtx();
  if (!ctx) {
    // Fallback to HTMLAudioElement if a single exact clip exists
    if (plan.length === 1 && plan[0].kind === 'clip') {
      const el = new Audio(resolveAssetUrl(plan[0].url));
      activeHtmlAudio = el;
      void el.play().catch(() => {
        speakChineseFallback(adaptAminoacForSpeech(aminoacText, mode));
      });
      return;
    }
    speakChineseFallback(adaptAminoacForSpeech(aminoacText, mode));
    return;
  }

  void (async () => {
    const needsAtlas = plan.some((item) => item.kind === 'syl');
    const uniqueClips = Array.from(
      new Set(
        plan
          .filter((item): item is { kind: 'clip'; url: string } => item.kind === 'clip')
          .map((item) => item.url)
      )
    );

    const [atlas, ...clipBuffers] = await Promise.all([
      needsAtlas ? loadPinyinAtlas(ctx) : Promise.resolve(null),
      ...uniqueClips.map((url) => fetchDecodeAudio(ctx, url)),
    ]);

    if (token !== activePlayToken) return; // cancelled by newer click

    const clipMap = new Map<string, AudioBuffer>();
    uniqueClips.forEach((url, i) => {
      const buf = clipBuffers[i];
      if (buf) clipMap.set(url, buf);
    });

    const rate = Math.max(0.88, Math.min(1.12, playbackRate));
    const crossfade = 0.022;
    let cursor = ctx.currentTime + 0.015;
    let scheduledAny = false;
    let prevWasAudio = false;

    for (const item of plan) {
      if (item.kind === 'pause') {
        cursor += item.sec / rate;
        prevWasAudio = false;
        continue;
      }

      let buf: AudioBuffer | null = null;
      let offset = 0;
      let dur = 0;

      if (item.kind === 'clip') {
        buf = clipMap.get(item.url) ?? null;
        if (!buf) continue;
        offset = 0;
        dur = buf.duration;
      } else if (item.kind === 'syl' && atlas) {
        const slice = atlas.slices.get(item.py);
        if (!slice) continue;
        buf = atlas.buffer;
        offset = slice[0];
        dur = slice[1];
      }

      if (!buf || dur <= 0.01) continue;

      const playedDur = dur / rate;
      const overlap = prevWasAudio ? Math.min(crossfade, playedDur * 0.35) : 0;
      const startAt = Math.max(ctx.currentTime + 0.005, cursor - overlap);

      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.connect(gain);
      gain.connect(ctx.destination);

      const fadeIn = overlap > 0 ? overlap : 0.006;
      const fadeOut = Math.min(0.018, playedDur * 0.25);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(1.0, startAt + fadeIn);
      if (playedDur > fadeIn + fadeOut) {
        gain.gain.setValueAtTime(1.0, startAt + playedDur - fadeOut);
      }
      gain.gain.linearRampToValueAtTime(0.0001, startAt + playedDur);

      src.start(startAt, offset, dur);
      activeSources.push(src);
      scheduledAny = true;
      cursor = startAt + playedDur;
      prevWasAudio = true;
    }

    if (!scheduledAny && token === activePlayToken) {
      speakChineseFallback(adaptAminoacForSpeech(aminoacText, mode));
    }
  })();
}

export function speakChinese(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  stopSpeech();
  speakChineseFallback(text);
}
