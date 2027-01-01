import { useMemo, useState } from 'react';
import { Clapperboard, Dices, IdCard, Lock, Sparkles, Volume2 } from 'lucide-react';
import { BLIND_BOX_MEMES } from '../data/toyData';
import { playArcadeSound, speakAminoac, speakChinese, stopSpeech } from '../engine/audio';
import {
  generateAminoacIdentity,
  TONE_MODES,
  translateToAminoac,
} from '../engine/translator';
import type { ToneMode } from '../engine/types';
import { CopyActionButton } from './CopyActionButton';
import { RealVoiceVideoDialog } from './RealVoiceVideoDialog';

const DEFAULT_HERO_ZH = '阿米诺斯!';
const DEFAULT_HERO_QUIP =
  '⭐ [镇站名句] 阿米诺斯本体 Aminoac！按汉语拼音语音，词尾 c 读 ts（像中文「次」的声母），点「听真人发音」还能看原声视频！';

interface HeroPlaygroundProps {
  mode: ToneMode;
  onModeChange: (m: ToneMode) => void;
  onBurst: (x: number, y: number, emojis: string[]) => void;
  onSendToCipher: (zh: string) => void;
  onSendNicknameToCert: (nickname: string) => void;
}

export function HeroPlayground({
  mode,
  onModeChange,
  onBurst,
  onSendToCipher,
  onSendNicknameToCert,
}: HeroPlaygroundProps) {
  const [toyTab, setToyTab] = useState<'sentence' | 'name'>('sentence');
  const [memeIdx, setMemeIdx] = useState(-1);
  const [inputZh, setInputZh] = useState(DEFAULT_HERO_ZH);
  const [activeQuip, setActiveQuip] = useState(DEFAULT_HERO_QUIP);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [realVoiceOpen, setRealVoiceOpen] = useState(false);

  const [nickname, setNickname] = useState('布津路人甲');

  const result = useMemo(() => translateToAminoac(inputZh, mode), [inputZh, mode]);
  const finalTranslated = result.translated;
  const lexicalTokens = useMemo(
    () => result.sourceTokens.filter((t) => !t.isPunct),
    [result.sourceTokens]
  );
  const activeToken =
    lexicalTokens.find((t) => t.id === selectedTokenId) ?? lexicalTokens[0] ?? null;

  const identity = useMemo(
    () => generateAminoacIdentity(nickname, mode),
    [nickname, mode]
  );

  const handleDrawBlindBox = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextIdx = (memeIdx + 1 + Math.floor(Math.random() * 3)) % BLIND_BOX_MEMES.length;
    const item = BLIND_BOX_MEMES[nextIdx];
    setToyTab('sentence');
    setMemeIdx(nextIdx);
    setInputZh(item.zh);
    setActiveQuip(`${item.emoji} [${item.tag}] ${item.quip}`);
    setSelectedTokenId(null);
    playArcadeSound('boing');
    onBurst(e.clientX, e.clientY, [item.emoji, '🎲', '✨', '💥']);
  };

  return (
    <section id="playground" className="toy-section stack-md" aria-label="首屏 10 秒实时交互区">
      {/* Punchy Hero Title + Mode Switcher */}
      <div className="between row-wrap">
        <div>
          <div className="row-wrap">
            <span className="nb-sticker" data-color="mint">
              ⚡ 10 秒主菜 · 免登录即玩
            </span>
            <span className="nb-sticker" data-color="pink">
              中文倒写暗号玩具
            </span>
          </div>
          <h1
            style={{
              fontSize: 'clamp(1.85rem, 1.35rem + 2vw, 2.85rem)',
              marginBlockStart: '0.5rem',
            }}
          >
            把任何中文一键变成阿米诺斯语！
          </h1>
          <p className="section-sub">
            原理简单到离谱：<strong>核心专名直映 + 普通词转拼音字母倒序 + 整句语序大反转</strong>。打字就能玩，3 秒出暗号。
          </p>
        </div>

        {/* Big Neo-Brutalist Blind Box Draw CTA */}
        <button
          type="button"
          className="nb-btn nb-btn-lg"
          data-tone="pink"
          onClick={handleDrawBlindBox}
        >
          <Dices size={20} aria-hidden="true" />
          <span>抽一句黑话盲盒!</span>
        </button>
      </div>

      {/* Main Toy Card */}
      <div className="nb-card nb-card-lg stack-md">
        {/* Top Row: Sentence vs Name Generator + Real Voice Video + Tone Toggle */}
        <div className="between row-wrap">
          <div className="row-wrap">
            <div className="row-wrap" role="tablist" aria-label="选择玩具玩法">
              <button
                type="button"
                role="tab"
                aria-selected={toyTab === 'sentence'}
                aria-pressed={toyTab === 'sentence'}
                className="nb-btn nb-btn-sm"
                onClick={() => {
                  playArcadeSound('pop');
                  setToyTab('sentence');
                }}
              >
                <Sparkles size={15} aria-hidden="true" />
                <span>中文实时译阿语</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={toyTab === 'name'}
                aria-pressed={toyTab === 'name'}
                className="nb-btn nb-btn-sm"
                onClick={() => {
                  playArcadeSound('pop');
                  setToyTab('name');
                }}
              >
                <IdCard size={15} aria-hidden="true" />
                <span>生成我的阿米语大名</span>
              </button>
            </div>
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              data-tone="coral"
              onClick={(e) => {
                stopSpeech();
                playArcadeSound('pop', 0.45);
                onBurst(e.clientX, e.clientY, ['🎬', '🗣️', '🔊', '🔥']);
                setRealVoiceOpen(true);
              }}
            >
              <Clapperboard size={15} aria-hidden="true" />
              <span>听真人发音</span>
            </button>
          </div>

          <div className="row-wrap" role="group" aria-label="选择阿米诺斯语声调风格">
            {(['normal', 'tone', 'tone2'] as ToneMode[]).map((m) => (
              <button
                key={m}
                type="button"
                className="nb-btn nb-btn-sm"
                aria-pressed={mode === m}
                onClick={() => {
                  playArcadeSound('pop');
                  onModeChange(m);
                }}
              >
                {TONE_MODES[m].short}
              </button>
            ))}
          </div>
        </div>

        {toyTab === 'sentence' ? (
          <>
            {/* Chinese Input Box */}
            <div className="stack-sm">
              <label htmlFor="hero-zh-input" className="text-xs" style={{ fontWeight: 900 }}>
                👇 输入任意中文（或点击右上角「抽一句黑话盲盒」）
              </label>
              <input
                id="hero-zh-input"
                type="text"
                className="nb-input"
                value={inputZh}
                onChange={(e) => {
                  setInputZh(e.target.value);
                  setActiveQuip('');
                  setSelectedTokenId(null);
                }}
                placeholder="试试输入：你好世界 / 今晚吃火锅 / 哈基米太可爱了..."
              />
            </div>

            {/* Vivid Yellow Output Box */}
            <div className="hero-output-box stack-sm">
              <div className="between row-wrap">
                <span
                  className="text-xs"
                  style={{ fontWeight: 900, color: '#111111' }}
                >
                  ✨ 阿米诺斯语（{TONE_MODES[mode].name}）
                </span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="nb-btn nb-btn-sm"
                    data-tone="mint"
                    onClick={(e) => {
                      playArcadeSound('chirp', 0.32);
                      onBurst(e.clientX, e.clientY, ['🔊', '🎵', '✨']);
                      speakAminoac(finalTranslated, mode, 1.0, inputZh);
                    }}
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    <span>听阿语发音</span>
                  </button>
                  <button
                    type="button"
                    className="nb-btn nb-btn-sm"
                    onClick={() => speakChinese(inputZh)}
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    <span>听中文</span>
                  </button>
                  <CopyActionButton
                    textToCopy={finalTranslated}
                    label="复制译文"
                    tone="sky"
                  />
                  <button
                    type="button"
                    className="nb-btn nb-btn-sm"
                    data-tone="dark"
                    onClick={() => onSendToCipher(inputZh)}
                  >
                    <Lock size={14} aria-hidden="true" />
                    <span>做成暗号考朋友</span>
                  </button>
                </div>
              </div>

              <div className="hero-output-text" lang="en">
                {finalTranslated || '输入中文，马上变身神秘咒语...'}
              </div>

              {activeQuip && (
                <p
                  className="text-sm"
                  style={{
                    fontWeight: 700,
                    color: '#111111',
                    backgroundColor: 'rgba(255,255,255,0.6)',
                    border: '2px solid #111',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.4rem 0.65rem',
                  }}
                >
                  {activeQuip}
                </p>
              )}
            </div>

            {/* Clickable Word Mirror Chips (3-second aha! moment) */}
            {lexicalTokens.length > 0 && (
              <div>
                <div className="text-xs text-muted" style={{ fontWeight: 800 }}>
                  🔍 点一下任意词块，看看它怎么翻跟头变成阿米语的（中#序 → 译#序）：
                </div>
                <div className="mirror-chip-row" role="list" aria-label="逐词镜像拆解">
                  {lexicalTokens.map((tok) => (
                    <button
                      key={tok.id}
                      type="button"
                      role="listitem"
                      className="mirror-chip"
                      data-role={tok.role}
                      data-active={activeToken?.id === tok.id}
                      onClick={() => {
                        playArcadeSound('pop');
                        setSelectedTokenId(tok.id);
                      }}
                    >
                      <span className="mirror-chip-badge">
                        #{tok.sourceIndex + 1}→{tok.targetIndex + 1}
                      </span>
                      <span>{tok.zh}</span>
                      <span className="mono">→ {tok.target}</span>
                    </button>
                  ))}
                </div>

                {activeToken && (
                  <div
                    className="row-wrap between"
                    style={{
                      marginBlockStart: '0.7rem',
                      padding: '0.6rem 0.85rem',
                      backgroundColor: 'var(--card-2)',
                      border: '2px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                    aria-live="polite"
                  >
                    <span className="text-sm" style={{ fontWeight: 700 }}>
                      💡 {activeToken.funHint}
                    </span>
                    <span className="nb-sticker" data-color={activeToken.role === 'dict' ? 'sky' : 'mint'}>
                      {activeToken.sourceLabel}
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* Name Generator Mode */
          <div className="stack-md">
            <div className="stack-sm">
              <label htmlFor="hero-name-input" className="text-xs" style={{ fontWeight: 900 }}>
                🏷️ 输入你的中文或英文昵称，领取你的阿米诺斯语身份大名：
              </label>
              <div className="row-wrap">
                <input
                  id="hero-name-input"
                  type="text"
                  className="nb-input"
                  style={{ flex: '1 1 14rem' }}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="输入你的名字或网名..."
                  maxLength={20}
                />
                {['小王', '哈基米本喵', '摸鱼侠', 'Alex'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="nb-btn nb-btn-sm"
                    onClick={() => {
                      playArcadeSound('pop');
                      setNickname(sample);
                    }}
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="hero-output-box"
              style={{ backgroundColor: 'var(--candy-mint)' }}
            >
              <div className="between row-wrap">
                <span className="nb-sticker" data-color="yellow">
                  {identity.badge}
                </span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="nb-btn nb-btn-sm"
                    onClick={(e) => {
                      playArcadeSound('bling', 0.32);
                      onBurst(e.clientX, e.clientY, ['🏷️', '👑', '✨']);
                      speakAminoac(identity.aminoacName, mode, 1.0, identity.nickname);
                    }}
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    <span>听大名发音</span>
                  </button>
                  <button
                    type="button"
                    className="nb-btn nb-btn-sm"
                    data-tone="dark"
                    onClick={() => onSendNicknameToCert(identity.nickname)}
                  >
                    🏆 用这个名字印等级证书 →
                  </button>
                </div>
              </div>

              <div style={{ marginBlockStart: '0.85rem' }}>
                <div className="text-xs" style={{ fontWeight: 800, color: '#111' }}>
                  你好，「{identity.nickname}」！你在阿米诺斯世界的尊姓大名是：
                </div>
                <div className="hero-output-text" style={{ marginBlockStart: '0.2rem' }}>
                  {identity.aminoacName}
                </div>
                <div
                  className="text-sm"
                  style={{ marginBlockStart: '0.5rem', fontWeight: 800, color: '#111' }}
                >
                  官方授予头衔：{identity.titleZh}（<span className="mono">{identity.titleAm}</span>）
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <RealVoiceVideoDialog
        open={realVoiceOpen}
        onClose={() => setRealVoiceOpen(false)}
      />
    </section>
  );
}
