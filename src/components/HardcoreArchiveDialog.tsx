import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ExternalLink,
  Library,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { playArcadeSound, speakAminoac, speakChinese } from '../engine/audio';
import {
  AMINOAC_CORE_DICT,
  decodeFromAminoac,
  TONE_MODES,
  translateParagraphs,
} from '../engine/translator';
import type { ToneMode } from '../engine/types';
import { CopyActionButton } from './CopyActionButton';

interface HardcoreArchiveDialogProps {
  open: boolean;
  initialTab?: 'grammar' | 'dict' | 'translator';
  onClose: () => void;
}

const REPO_URL = 'https://github.com/Aminoacteam/AminoacTranslate';

export function HardcoreArchiveDialog({
  open,
  initialTab = 'grammar',
  onClose,
}: HardcoreArchiveDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<'grammar' | 'dict' | 'translator'>(initialTab);
  const [dictQuery, setDictQuery] = useState('');
  const [dictLimit, setDictLimit] = useState(80);

  // Full multi-paragraph bidirectional translator state
  const [direction, setDirection] = useState<'zh2am' | 'am2zh'>('zh2am');
  const [trMode, setTrMode] = useState<ToneMode>('normal');
  const [trInput, setTrInput] = useState(
    '你好世界！\n阿米诺斯联邦共和国布津市发来贺电。\n今晚谁请客吃夜宵？'
  );

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Fallback click-outside dismiss for Safari
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => { pressedOutside = outside(e); };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const filteredDict = useMemo(() => {
    const q = dictQuery.trim().toLowerCase();
    return Object.entries(AMINOAC_CORE_DICT).filter(([zh, am]) => {
      if (!q) return true;
      return zh.toLowerCase().includes(q) || am.toLowerCase().includes(q);
    });
  }, [dictQuery]);

  const trOutput = useMemo(() => {
    if (!trInput.trim()) return '';
    if (direction === 'zh2am') {
      return translateParagraphs(trInput, trMode);
    }
    return trInput
      .split('\n')
      .map((line) => (line.trim() ? decodeFromAminoac(line).restoredText : ''))
      .join('\n');
  }, [trInput, direction, trMode]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="archive-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="archive-header">
        <div>
          <h1 id="archive-dialog-title" style={{ fontSize: '1.15rem', fontWeight: 900 }}>
            📚 隐藏菜单 · 阿米诺斯语硬核档案馆
          </h1>
          <div className="text-xs" style={{ fontWeight: 700 }}>
            给真正上头的 5% 深度玩家：正经语法书 · 331 条官方词典 · 完整双向翻译器
          </div>
        </div>
        <button
          type="button"
          className="nb-btn nb-btn-sm"
          onClick={onClose}
          aria-label="关闭硬核档案馆"
        >
          <X size={16} aria-hidden="true" />
          <span>关闭</span>
        </button>
      </div>

      <div className="archive-body stack-md">
        {/* Sub-nav Tabs */}
        <div className="row-wrap" role="tablist" aria-label="硬核档案馆分类">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'grammar'}
            aria-pressed={tab === 'grammar'}
            className="nb-btn nb-btn-sm"
            onClick={() => {
              playArcadeSound('pop');
              setTab('grammar');
            }}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>正经语法与造词规则</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'dict'}
            aria-pressed={tab === 'dict'}
            className="nb-btn nb-btn-sm"
            onClick={() => {
              playArcadeSound('pop');
              setTab('dict');
            }}
          >
            <Library size={14} aria-hidden="true" />
            <span>完整词典 ({Object.keys(AMINOAC_CORE_DICT).length} 条)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'translator'}
            aria-pressed={tab === 'translator'}
            className="nb-btn nb-btn-sm"
            onClick={() => {
              playArcadeSound('pop');
              setTab('translator');
            }}
          >
            <ArrowLeftRight size={14} aria-hidden="true" />
            <span>多段双向翻译器 & 仓库</span>
          </button>
        </div>

        {/* Tab 1: Serious Grammar & Worldview */}
        {tab === 'grammar' && (
          <div className="stack-md">
            <div className="nb-card" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <h2 style={{ fontSize: '1.05rem', marginBlockEnd: '0.5rem' }}>
                一、阿米诺斯语核心构词四步法则
              </h2>
              <ol
                style={{
                  listStyle: 'decimal',
                  paddingInlineStart: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  fontSize: '0.92rem',
                }}
              >
                <li>
                  <strong>官方核心词典最长匹配优先：</strong>331 个官方地名、政权、历史人名与核心高频词（如
                  <code className="mono"> 布津市 → Bukinh</code>、<code className="mono">阿米诺斯 → Aminoac</code>（按汉语拼音，词尾 c 读 ts）、
                  <code className="mono">阿米诺斯联邦共和国 → Ougehgnog Gnabnail Aminoac</code>）优先直接映射。
                </li>
                <li>
                  <strong>自然汉语分词 + 拼音三声调转写：</strong>未命中专名词典的中文词，先按自然语义分词，再按三种声调风格转为拼音（`ü` 统一写作 `v`）。
                </li>
                <li>
                  <strong>词内字符镜像倒序：</strong>每个词的拼音按 Unicode 字符簇完整倒排（如 `nihao → oahin`、`huanying → gniynauh`，因此常见镜像二合字母 `gn / hz / hc / hs`）。
                </li>
                <li>
                  <strong>整句词序反转（OVS）+ 括号同步翻转：</strong>整句内各词（含逗号）头尾倒序排列，多句同步倒序，成对括号与引号同步翻转方向（如 `测试（你好） → （Oahin） ihsec`），句首自动大写。
                </li>
              </ol>
            </div>

            <div className="archive-table-wrap">
              <table className="archive-table">
                <thead>
                  <tr>
                    <th>声调风格</th>
                    <th>输入示例</th>
                    <th>输出结果</th>
                    <th>特征说明</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 800 }}>无声调 (NORMAL)</td>
                    <td>你好世界</td>
                    <td className="mono" style={{ fontWeight: 800 }}>Eijihs oahin</td>
                    <td>移除全部声调，最流畅的日常书写形态</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 800 }}>古韵 (TONE)</td>
                    <td>你好世界</td>
                    <td className="mono" style={{ fontWeight: 800 }}>Èijìhs oǎhǐn</td>
                    <td>保留完整声调符号（NFC 组合音标安全倒排）</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 800 }}>音韵 (TONE2)</td>
                    <td>你好世界</td>
                    <td className="mono" style={{ fontWeight: 800 }}>4eij4ihs o3ah3in</td>
                    <td>声调数字紧跟主元音，方便反推原汉字声调</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 800 }}>成对括号保护</td>
                    <td>测试（你好）</td>
                    <td className="mono" style={{ fontWeight: 800 }}>（Oahin） ihsec</td>
                    <td>反转词序时同步对调括号朝向，拒绝鬼畜排版</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div
              className="nb-card"
              style={{
                backgroundColor: 'var(--card-2)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h2 style={{ fontSize: '1.02rem', marginBlockEnd: '0.45rem' }}>
                二、阿米诺斯世界观速写
              </h2>
              <p className="text-sm text-muted">
                阿米诺斯语（<strong className="mono">Aminoacish</strong>，按汉语拼音语音，国名 <strong className="mono">Aminoac</strong> 词尾 c 读 <strong className="mono">ts [tsʰ]</strong>）由<strong>布津市（<span className="mono">Bukinh</span>）</strong>负责规范与管理，隶属阿米诺斯联邦共和国（<strong className="mono">Ougehgnog Gnabnail Aminoac</strong>），通用货币为诺镑（<strong className="mono">Nob Bang</strong>）。其日常书写以汉语拼音镜像倒写为骨架，并收录了 331 条官方人名、政区、机构与文化专名词典。
              </p>
            </div>
          </div>
        )}

        {/* Tab 2: Full 331 Official Dictionary */}
        {tab === 'dict' && (
          <div className="stack-md">
            <div className="row-wrap">
              <div style={{ position: 'relative', flex: '1 1 16rem' }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    insetInlineStart: '0.8rem',
                    insetBlockStart: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                  }}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  role="searchbox"
                  className="nb-input"
                  style={{ paddingInlineStart: '2.35rem', paddingBlock: '0.55rem' }}
                  value={dictQuery}
                  onChange={(e) => {
                    setDictQuery(e.target.value);
                    setDictLimit(80);
                  }}
                  placeholder="搜索中文或阿米诺斯语（如：布津、Aminoac、哈基米、诺镑）..."
                  aria-label="搜索 331 条完整阿米诺斯词典"
                />
              </div>
              <span className="nb-sticker" data-color="sky">
                命中 {filteredDict.length} 条
              </span>
            </div>

            <div className="archive-table-wrap">
              <table className="archive-table">
                <thead>
                  <tr>
                    <th>中文词条</th>
                    <th>阿米诺斯语 (AM)</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDict.slice(0, dictLimit).map(([zh, am]) => (
                    <tr key={zh}>
                      <td style={{ fontWeight: 800 }}>{zh}</td>
                      <td className="mono" style={{ fontWeight: 800 }}>{am}</td>
                      <td>
                        <div className="row-wrap">
                          <button
                            type="button"
                            className="nb-btn nb-btn-sm"
                            data-tone="mint"
                            onClick={() => speakAminoac(am, 'normal', 1.0, zh)}
                          >
                            <Volume2 size={13} aria-hidden="true" />
                            <span>听</span>
                          </button>
                          <button
                            type="button"
                            className="nb-btn nb-btn-sm"
                            onClick={() => speakChinese(zh)}
                          >
                            中文
                          </button>
                          <CopyActionButton textToCopy={am} label="复制" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredDict.length > dictLimit && (
              <button
                type="button"
                className="nb-btn"
                style={{ alignSelf: 'center' }}
                onClick={() => setDictLimit((n) => n + 100)}
              >
                展开更多（还有 {filteredDict.length - dictLimit} 条）
              </button>
            )}
          </div>
        )}

        {/* Tab 3: Multi-Paragraph Bidirectional Translator + GitHub Repo Link */}
        {tab === 'translator' && (
          <div className="stack-md">
            <div className="between row-wrap">
              <button
                type="button"
                className="nb-btn nb-btn-sm"
                data-tone="sky"
                onClick={() => {
                  playArcadeSound('pop');
                  const next = direction === 'zh2am' ? 'am2zh' : 'zh2am';
                  setDirection(next);
                  setTrInput(
                    next === 'zh2am'
                      ? '你好世界！\n阿米诺斯联邦共和国布津市发来贺电。'
                      : 'Eijihs Oahin!\nBukinh oadial gniynauh.'
                  );
                }}
              >
                <ArrowLeftRight size={14} aria-hidden="true" />
                <span>
                  当前方向：{direction === 'zh2am' ? '中文 → 阿米诺斯语' : '阿米诺斯语 → 拼音/词典反查'}
                </span>
              </button>

              {direction === 'zh2am' && (
                <div className="row-wrap">
                  {(['normal', 'tone', 'tone2'] as ToneMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="nb-btn nb-btn-sm"
                      aria-pressed={trMode === m}
                      onClick={() => setTrMode(m)}
                    >
                      {TONE_MODES[m].short}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <textarea
              className="nb-textarea"
              value={trInput}
              onChange={(e) => setTrInput(e.target.value)}
              placeholder={
                direction === 'zh2am'
                  ? '粘贴多行中文段落，支持一键批量译成阿米诺斯语...'
                  : '粘贴阿米诺斯语文本，自动反查 331 核心词典并还原普通拼音...'
              }
              aria-label="多段双向翻译输入框"
            />

            <div className="hero-output-box" style={{ backgroundColor: 'var(--candy-mint)' }}>
              <div className="between row-wrap" style={{ marginBlockEnd: '0.4rem' }}>
                <strong className="text-xs" style={{ color: '#111' }}>
                  {direction === 'zh2am'
                    ? '阿米诺斯语多段译文（纯前端 1:1 复刻内核）'
                    : '逆向还原（331 核心词典 + 拼音）'}
                </strong>
                <CopyActionButton textToCopy={trOutput} label="复制全部结果" tone="yellow" />
              </div>
              <pre
                className="mono"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  fontSize: '0.95rem',
                  fontWeight: 800,
                  color: '#111',
                }}
              >
                {trOutput || '等待输入...'}
              </pre>
            </div>

            {/* Official AminoacTranslate Repository Banner */}
            <div
              className="nb-card between row-wrap"
              style={{
                backgroundColor: 'var(--candy-yellow)',
                color: '#111111',
                borderColor: '#111111',
                boxShadow: '5px 5px 0 #111111',
              }}
            >
              <div style={{ flex: '1 1 16rem' }}>
                <div style={{ fontWeight: 900, fontSize: '1rem' }}>
                  🚀 需要离线真倒放语音、拼音转汉字 Viterbi 解码、PDF/DOCX/字幕批量翻译？
                </div>
                <p className="text-xs" style={{ fontWeight: 700, marginBlockStart: '0.25rem' }}>
                  前往完整桌面/移动端翻译器开源仓库：<strong>Aminoacteam/AminoacTranslate</strong>（支持 Windows / macOS / Android）
                </p>
              </div>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="nb-btn"
                data-tone="dark"
              >
                <span>打开 AminoacTranslate 仓库</span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
