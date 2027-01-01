import { useMemo, useState } from 'react';
import { Shuffle, Volume2, Zap } from 'lucide-react';
import { SOUND_BOARD_PADS } from '../data/toyData';
import { playArcadeSound, speakAminoac, speakChinese } from '../engine/audio';
import { translateToAminoac } from '../engine/translator';
import type { SoundPadCategory, SoundPadItem, ToneMode } from '../engine/types';

interface SoundboardWallProps {
  mode: ToneMode;
  clicks: Record<string, number>;
  onRecordClick: (padId: string) => void;
  onBurst: (x: number, y: number, emojis: string[]) => void;
}

const CATEGORIES: Array<{ key: SoundPadCategory; label: string }> = [
  { key: 'all', label: '全部 20 键' },
  { key: 'greet', label: '👋 打招呼' },
  { key: 'vibe', label: '🐟 日常发疯' },
  { key: 'social', label: '🔥 社交神器' },
  { key: 'lore', label: '⭐ 官方玩梗' },
];

export function SoundboardWall({
  mode,
  clicks,
  onRecordClick,
  onBurst,
}: SoundboardWallProps) {
  const [category, setCategory] = useState<SoundPadCategory>('all');
  const [voiceMode, setVoiceMode] = useState<'aminoac' | 'zh' | 'synth'>('aminoac');
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [lastPad, setLastPad] = useState<SoundPadItem>(SOUND_BOARD_PADS[0]);

  const totalClicks = useMemo(
    () => Object.values(clicks).reduce((sum, n) => sum + n, 0),
    [clicks]
  );

  const visiblePads = useMemo(() => {
    const list =
      category === 'all'
        ? SOUND_BOARD_PADS
        : SOUND_BOARD_PADS.filter((p) => p.category === category);
    return list.map((p) => ({
      ...p,
      aminoac: translateToAminoac(p.zh, mode).translated,
    }));
  }, [category, mode]);

  const triggerPad = (
    pad: SoundPadItem & { aminoac: string },
    clientX: number,
    clientY: number
  ) => {
    setPressedId(pad.id);
    setLastPad(pad);
    onRecordClick(pad.id);
    playArcadeSound(pad.synthFlavor, voiceMode === 'synth' ? 1.0 : 0.3);
    onBurst(clientX, clientY, pad.particles);

    if (voiceMode === 'aminoac') {
      speakAminoac(pad.aminoac, mode, 1.0, pad.zh);
    } else if (voiceMode === 'zh') {
      speakChinese(pad.zh);
    }

    window.setTimeout(() => {
      setPressedId((curr) => (curr === pad.id ? null : curr));
    }, 140);
  };

  const handleRandomMash = (e: React.MouseEvent<HTMLButtonElement>) => {
    const pick = visiblePads[Math.floor(Math.random() * visiblePads.length)];
    if (!pick) return;
    triggerPad(pick, e.clientX, e.clientY);
  };

  const lastAminoac = translateToAminoac(lastPad.zh, mode).translated;

  return (
    <section id="soundboard" className="toy-section stack-md" aria-label="彩色按钮语音墙">
      <div className="section-head">
        <div>
          <span className="nb-sticker" data-color="orange">
            🎛️ 1 分钟小食 · 解压语音按钮墙
          </span>
          <h2 className="section-title">别背单词表了，来狂戳彩色按钮！</h2>
          <p className="section-sub">
            灵感来自 MyInstants 实体按键：点按发音 + 街机音效 + Emoji 粒子爆裂，戳着戳着就记住日常阿米语。
          </p>
        </div>

        <div className="row-wrap">
          <span className="nb-sticker" data-color="yellow">
            <Zap size={14} aria-hidden="true" />
            <span>已狂戳 {totalClicks} 下</span>
          </span>
          <button
            type="button"
            className="nb-btn nb-btn-sm"
            data-tone="mint"
            onClick={handleRandomMash}
          >
            <Shuffle size={14} aria-hidden="true" />
            <span>帮我乱按一个!</span>
          </button>
        </div>
      </div>

      {/* Category Filter & Voice Flavor Switcher */}
      <div className="between row-wrap">
        <div className="row-wrap" role="group" aria-label="按钮墙分类筛选">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              className="nb-btn nb-btn-sm"
              aria-pressed={category === c.key}
              onClick={() => {
                playArcadeSound('pop');
                setCategory(c.key);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="row-wrap" role="group" aria-label="按键发声方式">
          <span className="text-xs text-muted" style={{ fontWeight: 800 }}>
            <Volume2 size={13} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden="true" /> 按下播报：
          </span>
          {(
            [
              ['aminoac', '阿米语发音'],
              ['zh', '中文原义'],
              ['synth', '仅解压音效'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className="nb-btn nb-btn-sm"
              aria-pressed={voiceMode === k}
              onClick={() => setVoiceMode(k)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Quip Ticker Box */}
      <div
        className="nb-card"
        style={{
          padding: '0.8rem 1rem',
          backgroundColor: 'var(--card-2)',
          boxShadow: 'var(--shadow-sm)',
        }}
        aria-live="polite"
      >
        <div className="between row-wrap">
          <div className="row-wrap">
            <span style={{ fontSize: '1.35rem' }} aria-hidden="true">{lastPad.emoji}</span>
            <strong style={{ fontSize: '1rem' }}>{lastPad.zh}</strong>
            <span className="mono" style={{ fontWeight: 900 }}>
              → {lastAminoac}
            </span>
          </div>
          <span className="text-sm text-muted" style={{ fontWeight: 700 }}>
            {lastPad.quips}
          </span>
        </div>
      </div>

      {/* 3D Tactile Colored Arcade Soundboard Grid */}
      <div className="soundboard-grid" role="list" aria-label="阿米诺斯语日常用语语音按钮">
        {visiblePads.map((pad) => {
          const count = clicks[pad.id] ?? 0;
          return (
            <div key={pad.id} role="listitem" className="sound-pad-shell">
              <button
                type="button"
                className="sound-pad-btn"
                data-color={pad.color}
                data-pressed={pressedId === pad.id}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX || rect.left + rect.width / 2;
                  const y = e.clientY || rect.top + rect.height / 2;
                  triggerPad(pad, x, y);
                }}
              >
                {count > 0 && (
                  <span className="pad-count-badge" aria-label={`已点击 ${count} 次`}>
                    ×{count}
                  </span>
                )}
                <span className="pad-emoji" aria-hidden="true">
                  {pad.emoji}
                </span>
                <span className="pad-zh">{pad.zh}</span>
                <span className="pad-am" lang="en">
                  {pad.aminoac}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
