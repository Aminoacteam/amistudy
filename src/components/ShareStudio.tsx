import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Download, Eye, Link2, Lock, Sparkles } from 'lucide-react';
import { getCertRank } from '../data/toyData';
import { playArcadeSound } from '../engine/audio';
import { createSecretShareUrl } from '../engine/cipher';
import { generateAminoacIdentity, translateToAminoac } from '../engine/translator';
import type { SecretPayload, ToneMode } from '../engine/types';
import { CopyActionButton } from './CopyActionButton';

interface ShareStudioProps {
  mode: ToneMode;
  quizScore: number | null;
  certNickname: string;
  onCertNicknameChange: (name: string) => void;
  cipherText: string;
  onCipherTextChange: (text: string) => void;
  onPreviewSecret: (payload: SecretPayload) => void;
  onBurst: (x: number, y: number, emojis: string[]) => void;
}

const CERT_THEMES = [
  { key: 'yellow', label: '经典柠檬黄', header: '#FFE14D', accent: '#38E4AE', badge: '#FF7AB8' },
  { key: 'mint', label: '布津薄荷绿', header: '#38E4AE', accent: '#FFE14D', badge: '#66CCFF' },
  { key: 'pink', label: '电光盲盒粉', header: '#FF7AB8', accent: '#FFE14D', badge: '#38E4AE' },
] as const;

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  let line = '';
  let currY = y;
  for (const ch of Array.from(text)) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = ch;
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, currY);
}

export function ShareStudio({
  mode,
  quizScore,
  certNickname,
  onCertNicknameChange,
  cipherText,
  onCipherTextChange,
  onPreviewSecret,
  onBurst,
}: ShareStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mascotRef = useRef<HTMLImageElement | null>(null);
  const [mascotReady, setMascotReady] = useState(false);
  const [certThemeKey, setCertThemeKey] = useState<'yellow' | 'mint' | 'pink'>('yellow');
  const [senderName, setSenderName] = useState(certNickname || '神秘好友');

  const effectiveScore = quizScore ?? 4;
  const rank = getCertRank(effectiveScore);
  const isOfficialCertified = quizScore !== null;
  const identity = useMemo(
    () => generateAminoacIdentity(certNickname || '布津路人甲', mode),
    [certNickname, mode]
  );

  const certTheme = CERT_THEMES.find((t) => t.key === certThemeKey) ?? CERT_THEMES[0];

  // Preload mascot image for crisp canvas drawing
  useEffect(() => {
    const img = new Image();
    img.src = './amilogo.png';
    img.onload = () => {
      mascotRef.current = img;
      setMascotReady(true);
    };
  }, []);

  // Render high-res Neo-Brutalist certificate onto HTML5 Canvas (1200 x 800)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1200;
    const H = 800;
    canvas.width = W;
    canvas.height = H;

    // 1. Cream paper background + subtle comic dots
    ctx.fillStyle = '#FFFDF2';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(17, 17, 17, 0.08)';
    for (let x = 24; x < W; x += 28) {
      for (let y = 24; y < H; y += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Outer thick Neo-Brutalist frame with hard shadow
    ctx.fillStyle = '#111111';
    ctx.fillRect(46, 46, W - 80, H - 80);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(34, 34, W - 80, H - 80);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#111111';
    ctx.strokeRect(34, 34, W - 80, H - 80);

    // 3. Top Header Band
    ctx.fillStyle = certTheme.header;
    ctx.fillRect(38, 38, W - 88, 128);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(34, 166);
    ctx.lineTo(W - 46, 166);
    ctx.stroke();

    // Header text
    ctx.fillStyle = '#111111';
    ctx.font = '900 44px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('布津市 · 阿米诺斯语等级证书', 84, 108);
    ctx.font = '800 22px "JetBrains Mono", Consolas, monospace';
    ctx.fillText('BUKINH OFFICIAL AMINOAC CERTIFICATE · AMISTUDY', 84, 145);

    // Mascot badge on top-right
    if (mascotRef.current && mascotReady) {
      ctx.fillStyle = '#111111';
      ctx.fillRect(W - 208, 60, 124, 124);
      ctx.fillStyle = certTheme.accent;
      ctx.fillRect(W - 216, 52, 124, 124);
      ctx.lineWidth = 5;
      ctx.strokeRect(W - 216, 52, 124, 124);
      ctx.drawImage(mascotRef.current, W - 208, 60, 108, 108);
    }

    // 4. Recipient Block
    ctx.fillStyle = '#474747';
    ctx.font = '800 24px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('经布津市（Bukinh）阿米诺斯语管理委员会郑重认证：', 84, 232);

    ctx.fillStyle = '#111111';
    ctx.font = '900 58px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(identity.nickname, 84, 308);

    // Aminoac Name Pill
    const amText = `阿米语大名：${identity.aminoacName}`;
    ctx.font = '900 30px "JetBrains Mono", "Microsoft YaHei", monospace';
    const pillW = Math.min(920, ctx.measureText(amText).width + 54);
    ctx.fillStyle = '#111111';
    ctx.fillRect(90, 340, pillW, 60);
    ctx.fillStyle = certTheme.accent;
    ctx.fillRect(84, 334, pillW, 60);
    ctx.lineWidth = 4;
    ctx.strokeRect(84, 334, pillW, 60);
    ctx.fillStyle = '#111111';
    ctx.fillText(amText, 110, 375);

    // 5. Giant Level & Title Card
    ctx.fillStyle = '#111111';
    ctx.fillRect(92, 434, W - 184, 170);
    ctx.fillStyle = '#FFFDF2';
    ctx.fillRect(84, 426, W - 184, 170);
    ctx.lineWidth = 5;
    ctx.strokeRect(84, 426, W - 184, 170);

    // Rank Sticker inside box
    ctx.fillStyle = certTheme.badge;
    ctx.fillRect(114, 452, 230, 50);
    ctx.lineWidth = 4;
    ctx.strokeRect(114, 452, 230, 50);
    ctx.fillStyle = '#111111';
    ctx.font = '900 28px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(rank.level, 134, 487);

    ctx.font = '900 38px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(rank.title, 368, 491);

    ctx.fillStyle = '#333333';
    ctx.font = '700 24px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    drawWrappedText(ctx, `官方评语：${rank.comment}`, 114, 542, W - 216, 34);

    // 6. Rotated Comic Red Stamp on bottom right
    ctx.save();
    ctx.translate(W - 210, H - 155);
    ctx.rotate(-0.16);
    ctx.strokeStyle = '#E63946';
    ctx.fillStyle = 'rgba(230, 57, 70, 0.1)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#E63946';
    ctx.textAlign = 'center';
    ctx.font = '900 22px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(isOfficialCertified ? '布津测验章' : '布津体验章', 0, -6);
    ctx.font = '900 18px "JetBrains Mono", monospace';
    ctx.fillText(isOfficialCertified ? `SCORE ${quizScore}/5` : 'OAHIN!', 0, 22);
    ctx.restore();

    // 7. Footer Serial & Date
    const dateStr = new Date().toISOString().slice(0, 10);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#555555';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`签发机关：布津市阿米诺斯语管理委员会（Bukinh） · 编号 BK-${dateStr.replace(/-/g, '')}`, 84, H - 96);
    ctx.fillText(`接头暗号：Eijihs Oahin! · 签发日期 ${dateStr}`, 84, H - 64);
  }, [identity, rank, certTheme, mascotReady, isOfficialCertified, quizScore]);

  const handleDownloadPng = (e: React.MouseEvent<HTMLButtonElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playArcadeSound('fanfare');
    onBurst(e.clientX, e.clientY, ['🏆', '📸', '🎉', '✨']);
    const link = document.createElement('a');
    link.download = `aminoac-cert-${identity.nickname}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  // Cipher link calculation
  const cipherPreview = useMemo(
    () => translateToAminoac(cipherText || '今晚谁请客吃夜宵？', mode).translated,
    [cipherText, mode]
  );

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return createSecretShareUrl({
      zh: cipherText.trim() || '今晚谁请客吃夜宵？',
      from: senderName.trim() || '神秘好友',
      mode,
    });
  }, [cipherText, senderName, mode]);

  return (
    <section id="share" className="toy-section stack-md" aria-label="社交分享与证书生成区">
      <div className="section-head">
        <div>
          <span className="nb-sticker" data-color="lilac">
            🎁 带走甜点 · 截图 & 发群考朋友
          </span>
          <h2 className="section-title">领一张搞笑证书，或发暗号去难为朋友！</h2>
          <p className="section-sub">
            玩完顺手带走社交货币：填昵称立刻出高清奖状 PNG，或者把悄悄话加密成专属链接丢进群里。
          </p>
        </div>
      </div>

      <div className="share-grid">
        {/* Card A: Funny X-Level Certificate PNG Generator */}
        <article className="nb-card nb-card-lg stack-md">
          <div className="between row-wrap">
            <div className="row">
              <Award size={20} aria-hidden="true" />
              <h3 style={{ fontSize: '1.18rem' }}>阿米诺斯语 X 级证书生成器</h3>
            </div>
            <span
              className="nb-sticker"
              data-color={isOfficialCertified ? 'mint' : 'yellow'}
            >
              {isOfficialCertified ? `已认证 ${quizScore}/5 题` : '未测验 · 体验预览'}
            </span>
          </div>

          <div className="row-wrap">
            <div style={{ flex: '1 1 12rem' }}>
              <label htmlFor="cert-nick-input" className="text-xs" style={{ fontWeight: 900, display: 'block', marginBlockEnd: '0.3rem' }}>
                填写领证昵称（实时印上奖状）
              </label>
              <input
                id="cert-nick-input"
                type="text"
                className="nb-input"
                value={certNickname}
                onChange={(e) => onCertNicknameChange(e.target.value)}
                placeholder="填你的大名或网名..."
                maxLength={18}
              />
            </div>
            <div>
              <span className="text-xs" style={{ fontWeight: 900, display: 'block', marginBlockEnd: '0.3rem' }}>
                证书皮肤
              </span>
              <div className="row-wrap">
                {CERT_THEMES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className="nb-btn nb-btn-sm"
                    aria-pressed={certThemeKey === t.key}
                    onClick={() => {
                      playArcadeSound('pop');
                      setCertThemeKey(t.key);
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="cert-canvas-frame">
            <canvas
              ref={canvasRef}
              className="cert-canvas"
              aria-label={`阿米诺斯语证书预览：${identity.nickname} 获得 ${rank.level} ${rank.title}`}
            />
          </div>

          <div className="between row-wrap">
            <span className="text-xs text-muted" style={{ fontWeight: 700 }}>
              {isOfficialCertified
                ? '已盖「测验通关章」，下载发朋友圈吧！'
                : '提示：完成上方 5 题闯关可升级为「官方测验通关章」！'}
            </span>
            <button
              type="button"
              className="nb-btn"
              data-tone="mint"
              onClick={handleDownloadPng}
            >
              <Download size={16} aria-hidden="true" />
              <span>下载高清证书 PNG</span>
            </button>
          </div>
        </article>

        {/* Card B: Aminoac Secret Cipher Challenge Link */}
        <article className="nb-card nb-card-lg stack-md">
          <div className="between row-wrap">
            <div className="row">
              <Lock size={20} aria-hidden="true" />
              <h3 style={{ fontSize: '1.18rem' }}>阿米诺斯语暗号加密链接</h3>
            </div>
            <span className="nb-sticker" data-color="pink">
              考朋友专用
            </span>
          </div>

          <p className="text-sm text-muted">
            写一句中文悄悄话或整蛊提问，加密成专属链接发给朋友。对方打开后<strong>先看到阿米语暗号</strong>，点击「撕开封条」才能揭晓原话！
          </p>

          <div className="stack-sm">
            <label htmlFor="cipher-msg-input" className="text-xs" style={{ fontWeight: 900 }}>
              1. 写一句想考朋友的中文原话：
            </label>
            <textarea
              id="cipher-msg-input"
              className="nb-textarea"
              value={cipherText}
              onChange={(e) => onCipherTextChange(e.target.value)}
              placeholder="比如：今晚谁请客吃火锅？ / 猜猜我是谁！"
              maxLength={120}
            />
            <div className="row-wrap">
              {[
                '今晚谁请客吃夜宵？',
                '别问，问就是大脑已经关机。',
                '老板来了，快切屏幕！',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="nb-btn nb-btn-sm"
                  onClick={() => {
                    playArcadeSound('pop');
                    onCipherTextChange(preset);
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="stack-sm">
            <label htmlFor="cipher-sender-input" className="text-xs" style={{ fontWeight: 900 }}>
              2. 你的署名（显示在密信封面上）：
            </label>
            <input
              id="cipher-sender-input"
              type="text"
              className="nb-input"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="神秘好友"
              maxLength={20}
            />
          </div>

          <div className="hero-output-box" style={{ backgroundColor: 'var(--candy-sky)' }}>
            <div className="text-xs" style={{ fontWeight: 900, color: '#111' }}>
              <Sparkles size={13} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden="true" />{' '}
              朋友点开后会先看到这句暗号：
            </div>
            <div
              className="mono"
              style={{
                fontSize: '1.15rem',
                fontWeight: 900,
                color: '#111',
                marginBlockStart: '0.35rem',
                overflowWrap: 'anywhere',
              }}
              lang="en"
            >
              {cipherPreview}
            </div>
          </div>

          <div className="row-wrap">
            <CopyActionButton
              textToCopy={shareUrl}
              label="复制暗号挑战链接"
              copiedLabel="链接已复制，快发群里!"
              tone="yellow"
              size="md"
            />
            <button
              type="button"
              className="nb-btn"
              onClick={() => {
                playArcadeSound('boing');
                onPreviewSecret({
                  zh: cipherText.trim() || '今晚谁请客吃夜宵？',
                  from: senderName.trim() || '神秘好友',
                  mode,
                });
              }}
            >
              <Eye size={16} aria-hidden="true" />
              <span>预览朋友拆信效果</span>
            </button>
          </div>

          <div className="text-xs text-muted row" style={{ alignItems: 'flex-start' }}>
            <Link2 size={14} style={{ flexShrink: 0, marginBlockStart: '2px' }} aria-hidden="true" />
            <span>纯前端 URL 加密，无需登录、不上传服务器，静态托管也能直接发给朋友玩！</span>
          </div>
        </article>
      </div>
    </section>
  );
}
