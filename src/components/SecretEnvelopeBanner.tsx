import { useState } from 'react';
import { LockOpen, Mail, Reply, Volume2, X } from 'lucide-react';
import { playArcadeSound, speakAminoac, speakChinese } from '../engine/audio';
import { translateToAminoac } from '../engine/translator';
import type { SecretPayload } from '../engine/types';

interface SecretEnvelopeBannerProps {
  secret: SecretPayload;
  onDismiss: () => void;
  onReplyJump: () => void;
  onBurst: (x: number, y: number, emojis: string[]) => void;
}

export function SecretEnvelopeBanner({
  secret,
  onDismiss,
  onReplyJump,
  onBurst,
}: SecretEnvelopeBannerProps) {
  const [unsealed, setUnsealed] = useState(false);
  const translated = translateToAminoac(secret.zh, secret.mode).translated;

  return (
    <section className="secret-envelope-card stack-md" aria-label="好友发来的阿米语密信">
      <div className="between row-wrap">
        <div className="row">
          <span className="nb-sticker" data-color="yellow">
            <Mail size={14} aria-hidden="true" />
            <span>来自「{secret.from}」的阿米诺斯语密信！</span>
          </span>
        </div>
        <button
          type="button"
          className="nb-btn nb-btn-sm"
          onClick={onDismiss}
          aria-label="收起密信卡片"
        >
          <X size={15} aria-hidden="true" />
          <span>收起</span>
        </button>
      </div>

      <div className="hero-output-box" style={{ backgroundColor: '#ffffff' }}>
        <div className="text-xs" style={{ fontWeight: 800, color: '#474747', marginBlockEnd: '0.25rem' }}>
          先别偷看！你能从这句阿米语暗号里猜出 TA 想说什么吗？
        </div>
        <div className="hero-output-text" lang="en">
          {translated}
        </div>
      </div>

      {unsealed ? (
        <div
          className="nb-card"
          style={{ backgroundColor: '#38e4ae', color: '#111111', borderColor: '#111111' }}
        >
          <div className="text-xs" style={{ fontWeight: 900 }}>
            🔓 封条已撕开！原话揭晓：
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 900, marginBlockStart: '0.25rem' }}>
            「{secret.zh}」
          </div>
          <div className="row-wrap" style={{ marginBlockStart: '0.75rem' }}>
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              onClick={() => speakChinese(secret.zh)}
            >
              <Volume2 size={14} aria-hidden="true" />
              <span>听中文原话</span>
            </button>
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              data-tone="yellow"
              onClick={onReplyJump}
            >
              <Reply size={14} aria-hidden="true" />
              <span>我也写一封暗号回敬 TA！</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="row-wrap">
          <button
            type="button"
            className="nb-btn"
            data-tone="yellow"
            onClick={(e) => {
              playArcadeSound('fanfare');
              onBurst(e.clientX, e.clientY, ['💌', '🔓', '🎉', '✨']);
              setUnsealed(true);
            }}
          >
            <LockOpen size={16} aria-hidden="true" />
            <span>撕开封条看中文原话！</span>
          </button>
          <button
            type="button"
            className="nb-btn"
            onClick={() => {
              playArcadeSound('pop', 0.32);
              speakAminoac(translated, secret.mode, 1.0, secret.zh);
            }}
          >
            <Volume2 size={16} aria-hidden="true" />
            <span>先听听阿语发音</span>
          </button>
        </div>
      )}
    </section>
  );
}
