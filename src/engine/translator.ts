import { pinyin } from 'pinyin-pro';
// Bundled official 331-entry dictionary synced directly from AminoacTranslate/dicts/aminoac.json
import aminoacRawData from '../data/aminoac.json' with { type: 'json' };
import type { AlignedToken, ToneMode, TranslationResult } from './types';

export const AMINOAC_CORE_DICT: Record<string, string> =
  aminoacRawData as Record<string, string>;

export const TONE_MODES: Record<
  ToneMode,
  { name: string; short: string; badge: string; sample: string }
> = {
  normal: {
    name: '无声调 · 日常',
    short: '无调',
    badge: '最常见',
    sample: 'Eijihs Oahin',
  },
  tone: {
    name: '古韵 · 标调',
    short: '古韵',
    badge: '带声调符',
    sample: 'Èijìhs Oahin',
  },
  tone2: {
    name: '音韵 · 数字',
    short: '音韵',
    badge: '数字标调',
    sample: '4eij4ihs Oahin',
  },
};

const PUNCT_ONLY_RE =
  /^[\s，,。\.！!？?；;：:、（）()[\]【】{}《》〈〉「」『』“”"'‘’—…·\-~～]+$/;
const ASCII_ONLY_RE = /^[A-Za-z0-9_@#%&+\-*/=<>'"`~^|]+$/;
const HANZI_RE = /[\u4e00-\u9fff]/;
// Exact match of AminoacTranslate/core/translate.py _SENTENCE_SPLIT_RE & _SENTENCE_TAIL_RE
const SENTENCE_SPLIT_RE = /[^。！？!?\n]+(?:[。！？!?]+|$)/g;
const SENTENCE_TAIL_RE = /^(.*?)([。！？!?]*)$/;

const OPEN_BRACKETS = new Set('（([【{《〈「『“‘'.split(''));
const BRACKET_SWAP_MAP: Record<string, string> = {
  '（': '）', '）': '（', '(': ')', ')': '(', '[': ']', ']': '[',
  '【': '】', '】': '【', '{': '}', '}': '{', '《': '》', '》': '《',
  '〈': '〉', '〉': '〈', '「': '」', '」': '「', '『': '』', '』': '『',
  '“': '”', '”': '“', '‘': '’', '’': '‘',
};

const TONE_CHAR_TO_TONE2: Record<string, string> = {
  ā: 'a1', á: 'a2', ǎ: 'a3', à: 'a4',
  ē: 'e1', é: 'e2', ě: 'e3', è: 'e4',
  ī: 'i1', í: 'i2', ǐ: 'i3', ì: 'i4',
  ō: 'o1', ó: 'o2', ǒ: 'o3', ò: 'o4',
  ū: 'u1', ú: 'u2', ǔ: 'u3', ù: 'u4',
  ǖ: 'v1', ǘ: 'v2', ǚ: 'v3', ǜ: 'v4',
  ü: 'v',
};

// Multi-char jieba phrases ported so pure-browser segmentation matches AminoacTranslate/core/translate.py
const JIEBA_ALIGNED_PHRASES = [
  '是不是', '十二点', '太棒了', '早上好', '吃火锅', '星期四', '刷手机',
  '不想', '上班', '下班', '摸鱼', '发财', '喜欢', '晚安', '早安', '救命',
  '可爱', '实在', '奶茶', '好人', '疯狂', '请客', '熬夜', '问题', '不大',
  '看看', '拯救', '小明', '欢迎', '来到', '今晚', '今天', '明天', '星期',
  '手机', '炸鸡', '那么', '情绪', '稳定', '这班', '一天', '下去', '别问',
  '就是', '大脑', '已经', '关机', '夜宵', '发誓', '一定', '睡觉', '钱包',
  '偷偷', '老板', '快切', '屏幕', '这波', '操作', '满分', '再说', '电量',
  '不足', '发来', '贺电',
];

// Two-char compounds Intl.Segmenter merges that jieba keeps split
const JIEBA_SPLIT_PAIRS: Record<string, string[]> = {
  想去: ['想', '去'],
  笑死: ['笑', '死'],
  好梦: ['好', '梦'],
  不下: ['不', '下'],
  吃夜: ['吃', '夜'],
  来了: ['来', '了'],
};

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function swapPairedBrackets(token: string): string {
  return Array.from(token)
    .map((ch) => BRACKET_SWAP_MAP[ch] ?? ch)
    .join('');
}

export function reverseUnicodeGraphemes(text: string): string {
  const nfc = text.normalize('NFC');
  const clusters: string[] = [];
  for (const ch of nfc) {
    if (clusters.length > 0 && /[\u0300-\u036f]/.test(ch)) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters.reverse().join('');
}

function stripToneMarks(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ü/g, 'v');
}

function toTone2FromSymbol(symbolPy: string): string {
  return Array.from(symbolPy.normalize('NFC').toLowerCase())
    .map((ch) => TONE_CHAR_TO_TONE2[ch] ?? ch)
    .join('');
}

function formatSyllablesForMode(syllables: string[], mode: ToneMode): string {
  const joined = syllables.join('');
  if (mode === 'tone') return joined.replace(/ü/g, 'v');
  if (mode === 'tone2') return toTone2FromSymbol(joined);
  return stripToneMarks(joined);
}

const zhSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('zh-CN', { granularity: 'word' })
    : null;

function segmentChinesePlain(text: string): string[] {
  if (!text) return [];
  if (zhSegmenter) {
    const tokens: string[] = [];
    for (const seg of zhSegmenter.segment(text)) {
      if (seg.segment.trim()) tokens.push(seg.segment);
    }
    return tokens;
  }
  return text.match(/[\u4e00-\u9fff]|[A-Za-z0-9]+|[^\s]/g) ?? [];
}

const AM_CORE_MULTI_KEYS = Object.keys(AMINOAC_CORE_DICT)
  .filter((k) => k.length >= 2)
  .sort((a, b) => b.length - a.length);

const COMBINED_PRIORITY_KEYS = Array.from(
  new Set([...AM_CORE_MULTI_KEYS, ...JIEBA_ALIGNED_PHRASES])
).sort((a, b) => b.length - a.length);

const PRIORITY_SPLIT_RE = new RegExp(
  '(' + COMBINED_PRIORITY_KEYS.map(escapeRegex).join('|') + ')',
  'g'
);

const PRIORITY_SET = new Set(COMBINED_PRIORITY_KEYS);

function tokenizeLikeCoreTranslate(text: string): string[] {
  const tokens: string[] = [];
  for (const part of text.split(PRIORITY_SPLIT_RE)) {
    if (!part) continue;
    if (PRIORITY_SET.has(part)) {
      tokens.push(part);
    } else {
      for (const seg of segmentChinesePlain(part)) {
        if (seg in JIEBA_SPLIT_PAIRS) {
          tokens.push(...JIEBA_SPLIT_PAIRS[seg]);
        } else {
          tokens.push(seg);
        }
      }
    }
  }
  return tokens;
}

function joinTokensSmart(tokens: string[]): string {
  const parts: string[] = [];
  let prevTok = '';
  for (const tok of tokens) {
    if (parts.length === 0) {
      parts.push(tok);
    } else if (PUNCT_ONLY_RE.test(tok) && !(tok && OPEN_BRACKETS.has(tok[0]))) {
      parts.push(tok);
    } else if (prevTok && OPEN_BRACKETS.has(prevTok[prevTok.length - 1])) {
      parts.push(tok);
    } else {
      parts.push(' ' + tok);
    }
    prevTok = tok;
  }
  return parts.join('').trim();
}

function capitalizeSentences(text: string): string {
  if (!text) return '';
  const chars = Array.from(text);
  const n = chars.length;
  let capitalizeNext = true;
  for (let i = 0; i < n; i++) {
    const c = chars[i];
    if (/[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/.test(c) && capitalizeNext) {
      chars[i] = c.toUpperCase();
      capitalizeNext = false;
    } else if (c === '。' || c === '！' || c === '!' || c === '？' || c === '?') {
      capitalizeNext = true;
    } else if (c === '.') {
      const prevIsDigit = i > 0 && /\d/.test(chars[i - 1]);
      const nextIsDigit = i + 1 < n && /\d/.test(chars[i + 1]);
      const isEllipsis = (i > 0 && chars[i - 1] === '.') || (i + 1 < n && chars[i + 1] === '.');
      if (!(prevIsDigit && nextIsDigit) && !isEllipsis) {
        capitalizeNext = true;
      }
    }
  }
  return chars.join('');
}

function buildContextPinyinPerChar(text: string): string[] {
  const chars = Array.from(text);
  const result = pinyin(text, {
    toneType: 'symbol',
    type: 'array',
    nonZh: 'spaced',
    v: true,
  });
  if (result.length === chars.length) {
    return result;
  }
  const out: string[] = [];
  let cursor = 0;
  for (const ch of chars) {
    if (HANZI_RE.test(ch)) {
      while (cursor < result.length && !/[a-zA-Z\u00C0-\u024F]/.test(result[cursor])) {
        cursor++;
      }
      out.push(result[cursor] ?? pinyin(ch, { toneType: 'symbol', v: true }));
      cursor++;
    } else {
      out.push(ch);
    }
  }
  return out;
}

/**
 * Pure static TypeScript port of AminoacTranslate/core/translate.py (zero backend required).
 * Matches detect_and_translate + translate_with_punctuation + dicts/aminoac.json verbatim.
 */
export function translateToAminoac(
  chineseText: string,
  mode: ToneMode = 'normal',
  options: {
    reverseWordOrder?: boolean;
    reverseSentenceOrder?: boolean;
    keepAscii?: boolean;
    autoCapitalize?: boolean;
  } = {}
): TranslationResult {
  const trimmed = (chineseText || '').trim();
  if (!trimmed) {
    return { zh: '', translated: '', mode, sourceTokens: [], targetTokens: [] };
  }

  const reverseWordOrder = options.reverseWordOrder ?? true;
  const reverseSentenceOrder = options.reverseSentenceOrder ?? true;
  const keepAscii = options.keepAscii ?? false;
  const autoCapitalize = options.autoCapitalize ?? true;

  if (trimmed in AMINOAC_CORE_DICT) {
    const val = AMINOAC_CORE_DICT[trimmed];
    const pySpaced = pinyin(trimmed, { toneType: 'symbol', separator: ' ', v: true });
    const tok: AlignedToken = {
      id: 'tok-0',
      sourceIndex: 0,
      targetIndex: 0,
      zh: trimmed,
      target: val,
      pinyin: pySpaced,
      styledPinyin: pySpaced,
      role: 'dict',
      sourceLabel: '官方词典',
      funHint: `命中官方核心词典（331 词库）：「${trimmed}」= ${val}`,
      isPunct: false,
    };
    return {
      zh: trimmed,
      translated: val,
      mode,
      sourceTokens: [tok],
      targetTokens: [tok],
    };
  }

  const rawSentences = (trimmed.match(SENTENCE_SPLIT_RE) ?? [trimmed])
    .map((s) => s.trim())
    .filter(Boolean);

  interface ProcessedSentence {
    rendered: string;
    sourceDrafts: Omit<AlignedToken, 'targetIndex'>[];
    orderedDrafts: Omit<AlignedToken, 'targetIndex'>[];
    tailToken: Omit<AlignedToken, 'targetIndex'> | null;
  }

  let srcCounter = 0;
  let punctCounter = 0;
  const processed: ProcessedSentence[] = [];

  for (const sentence of rawSentences) {
    const tailMatch = sentence.match(SENTENCE_TAIL_RE);
    const content = tailMatch ? tailMatch[1] : sentence;
    const delimiter = tailMatch ? tailMatch[2] : '';

    const contentChars = Array.from(content);
    const charPinyins = buildContextPinyinPerChar(content);

    const words = tokenizeLikeCoreTranslate(content).filter((w) => w.trim().length > 0);
    const sourceDrafts: Omit<AlignedToken, 'targetIndex'>[] = [];

    let charOffset = 0;
    for (const word of words) {
      while (charOffset < contentChars.length && /\s/.test(contentChars[charOffset])) {
        charOffset++;
      }
      const wordLen = Array.from(word).length;
      const wordCharPys = charPinyins.slice(charOffset, charOffset + wordLen);
      charOffset += wordLen;

      if (PUNCT_ONLY_RE.test(word)) {
        sourceDrafts.push({
          id: `punct-${punctCounter++}`,
          sourceIndex: -1,
          zh: word,
          target: reverseWordOrder ? swapPairedBrackets(word) : word,
          pinyin: '',
          styledPinyin: '',
          role: 'punct',
          sourceLabel: '标点',
          funHint: '成对括号/引号在倒序时同步翻转方向',
          isPunct: true,
        });
        continue;
      }

      const mySrcIdx = srcCounter++;
      const displayPinyin = wordCharPys
        .filter((s) => /[a-zA-Z\u00C0-\u024F]/.test(s))
        .join(' ');

      if (word in AMINOAC_CORE_DICT) {
        const dictVal = AMINOAC_CORE_DICT[word];
        sourceDrafts.push({
          id: `tok-${mySrcIdx}`,
          sourceIndex: mySrcIdx,
          zh: word,
          target: dictVal,
          pinyin: displayPinyin,
          styledPinyin: displayPinyin,
          role: 'dict',
          sourceLabel: '官方词典',
          funHint: `命中官方核心词典（331 词库）：「${word}」→ ${dictVal}`,
          isPunct: false,
        });
        continue;
      }

      if (keepAscii && ASCII_ONLY_RE.test(word)) {
        sourceDrafts.push({
          id: `tok-${mySrcIdx}`,
          sourceIndex: mySrcIdx,
          zh: word,
          target: word,
          pinyin: '',
          styledPinyin: word,
          role: 'ascii',
          sourceLabel: '原貌保留',
          funHint: '英文/数字原貌保留',
          isPunct: false,
        });
        continue;
      }

      const styledPy = HANZI_RE.test(word)
        ? formatSyllablesForMode(wordCharPys, mode)
        : word.toLowerCase();
      const reversed = reverseUnicodeGraphemes(styledPy);

      sourceDrafts.push({
        id: `tok-${mySrcIdx}`,
        sourceIndex: mySrcIdx,
        zh: word,
        target: reversed,
        pinyin: displayPinyin,
        styledPinyin: styledPy,
        role: 'pinyin',
        sourceLabel: '拼音镜像',
        funHint: `「${word}」→ 拼音 ${styledPy} → 字母倒序 → ${reversed}`,
        isPunct: false,
      });
    }

    const orderedDrafts = reverseWordOrder ? [...sourceDrafts].reverse() : [...sourceDrafts];
    const sentenceText = joinTokensSmart(orderedDrafts.map((t) => t.target));
    const tailToken: Omit<AlignedToken, 'targetIndex'> | null = delimiter
      ? {
          id: `punct-${punctCounter++}`,
          sourceIndex: -1,
          zh: delimiter,
          target: delimiter,
          pinyin: '',
          styledPinyin: '',
          role: 'punct',
          sourceLabel: '句末标点',
          funHint: '句末标点压阵收尾',
          isPunct: true,
        }
      : null;

    processed.push({
      rendered: sentenceText + delimiter,
      sourceDrafts,
      orderedDrafts,
      tailToken,
    });
  }

  const orderedSentences = reverseSentenceOrder ? [...processed].reverse() : [...processed];

  let tgtCounter = 0;
  const targetTokens: AlignedToken[] = [];
  const byId = new Map<string, AlignedToken>();

  for (const sent of orderedSentences) {
    for (const draft of sent.orderedDrafts) {
      const finalized: AlignedToken = {
        ...draft,
        targetIndex: draft.isPunct ? -1 : tgtCounter++,
      };
      targetTokens.push(finalized);
      byId.set(finalized.id, finalized);
    }
    if (sent.tailToken) {
      const finTail: AlignedToken = { ...sent.tailToken, targetIndex: -1 };
      targetTokens.push(finTail);
      byId.set(finTail.id, finTail);
    }
  }

  const sourceTokens: AlignedToken[] = [];
  for (const sent of processed) {
    for (const draft of sent.sourceDrafts) {
      sourceTokens.push(byId.get(draft.id)!);
    }
    if (sent.tailToken) {
      sourceTokens.push(byId.get(sent.tailToken.id)!);
    }
  }

  let translated = orderedSentences
    .map((s) => s.rendered)
    .filter(Boolean)
    .join(' ')
    .trim();

  if (autoCapitalize) {
    translated = capitalizeSentences(translated);
    const firstLex = targetTokens.find((t) => !t.isPunct);
    if (firstLex && firstLex.target) {
      firstLex.target = capitalizeSentences(firstLex.target);
    }
  }

  return {
    zh: trimmed,
    translated,
    mode,
    sourceTokens,
    targetTokens,
  };
}

export function translateParagraphs(text: string, mode: ToneMode = 'normal'): string {
  return text
    .split('\n')
    .map((line) => (line.trim() ? translateToAminoac(line, mode).translated : ''))
    .join('\n');
}

const AM_INVERSE_DICT: Record<string, string> = {};
for (const [zh, am] of Object.entries(AMINOAC_CORE_DICT)) {
  const low = am.toLowerCase();
  if (!AM_INVERSE_DICT[low] || zh.length < AM_INVERSE_DICT[low].length) {
    AM_INVERSE_DICT[low] = zh;
  }
}

export interface ReverseItem {
  foreign: string;
  restored: string;
  method: 'dict' | 'pinyin' | 'punct';
}

export function decodeFromAminoac(foreignText: string): {
  restoredText: string;
  items: ReverseItem[];
} {
  const trimmed = (foreignText || '').trim();
  if (!trimmed) return { restoredText: '', items: [] };

  const tailMatch = trimmed.match(/^(.*?)([。！？!?\.…]+)$/);
  const body = tailMatch ? tailMatch[1].trim() : trimmed;
  const tail = tailMatch ? tailMatch[2] : '';

  const tokens =
    body.match(/[A-Za-z\u00C0-\u024F\u1E00-\u1EFF0-9']+|[，,;；:：（）()]+/g) ?? [];
  const reversedOrder = [...tokens].reverse();

  const items: ReverseItem[] = reversedOrder.map((tok) => {
    if (PUNCT_ONLY_RE.test(tok)) {
      return { foreign: tok, restored: swapPairedBrackets(tok), method: 'punct' };
    }
    const low = tok.toLowerCase();
    const plain = stripToneMarks(tok).replace(/[1-5]/g, '');
    if (AM_INVERSE_DICT[low]) {
      return { foreign: tok, restored: AM_INVERSE_DICT[low], method: 'dict' };
    }
    if (plain && AM_INVERSE_DICT[plain]) {
      return { foreign: tok, restored: AM_INVERSE_DICT[plain], method: 'dict' };
    }
    return {
      foreign: tok,
      restored: reverseUnicodeGraphemes(low),
      method: 'pinyin',
    };
  });

  if (tail) {
    items.push({ foreign: tail, restored: tail, method: 'punct' });
  }

  return {
    restoredText: joinTokensSmart(items.map((it) => it.restored)),
    items,
  };
}

const FUN_TITLES = [
  { zh: '布津市特聘倒写大师', badge: '🏛️ 布津认证' },
  { zh: '阿米诺斯首席摸鱼专员', badge: '🐟 摸鱼之王' },
  { zh: '诺镑财富自由预备役', badge: '💰 暴富认证' },
  { zh: '深夜暗号破译狠人', badge: '🕵️ 密码天才' },
  { zh: '哈基米皇家铲屎官', badge: '🐱 喵星护法' },
  { zh: '布津语言局在逃天才', badge: '⚡ 语序奇才' },
  { zh: '倒背如流整活大王', badge: '🎲 整活冠军' },
];

export function generateAminoacIdentity(
  rawNickname: string,
  mode: ToneMode = 'normal'
): {
  nickname: string;
  aminoacName: string;
  titleZh: string;
  titleAm: string;
  badge: string;
} {
  const clean = rawNickname.trim() || '神秘路人';
  let hash = 0;
  for (const ch of clean) {
    hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  }
  const picked = FUN_TITLES[hash % FUN_TITLES.length];

  const aminoacName = HANZI_RE.test(clean)
    ? translateToAminoac(clean, mode).translated
    : capitalizeSentences(reverseUnicodeGraphemes(clean.toLowerCase()));

  return {
    nickname: clean,
    aminoacName,
    titleZh: picked.zh,
    titleAm: translateToAminoac(picked.zh, mode).translated,
    badge: picked.badge,
  };
}
