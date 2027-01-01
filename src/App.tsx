import { useCallback, useEffect, useRef, useState } from 'react';
import { BookMarked, ExternalLink, SunMoon } from 'lucide-react';
import { HardcoreArchiveDialog } from './components/HardcoreArchiveDialog';
import { HeroPlayground } from './components/HeroPlayground';
import { ParticleLayer, type EmojiParticle } from './components/ParticleLayer';
import { SecretEnvelopeBanner } from './components/SecretEnvelopeBanner';
import { ShareStudio } from './components/ShareStudio';
import { SoundboardWall } from './components/SoundboardWall';
import { TurboQuiz } from './components/TurboQuiz';
import { playArcadeSound } from './engine/audio';
import { clearSecretFromUrl, readSecretFromUrl } from './engine/cipher';
import {
  applyThemePreference,
  loadBestScore,
  loadPadClicks,
  loadThemePreference,
  loadToneMode,
  persistBestScore,
  persistPadClicks,
  persistToneMode,
} from './engine/storage';
import type { SecretPayload, ThemePreference, ToneMode } from './engine/types';

const REPO_URL = 'https://github.com/Aminoacteam/AminoacTranslate';

export function App() {
  const [toneMode, setToneMode] = useState<ToneMode>(loadToneMode);
  const [themePref, setThemePref] = useState<ThemePreference>(loadThemePreference);
  const [systemIsDark, setSystemIsDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const [padClicks, setPadClicks] = useState<Record<string, number>>(loadPadClicks);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [bestScore, setBestScore] = useState<number | null>(loadBestScore);
  const [certNickname, setCertNickname] = useState('布津路人甲');
  const [cipherText, setCipherText] = useState('今晚谁请客吃夜宵？');
  const [incomingSecret, setIncomingSecret] = useState<SecretPayload | null>(() =>
    readSecretFromUrl()
  );

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveTab, setArchiveTab] = useState<'grammar' | 'dict' | 'translator'>('grammar');

  // Emoji particle burst state
  const [particles, setParticles] = useState<EmojiParticle[]>([]);
  const nextParticleId = useRef(1);

  const isDarkResolved = themePref === 'dark' || (themePref === 'system' && systemIsDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener('change', onMediaChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'amistudy-color-scheme') {
        const next = loadThemePreference();
        setThemePref(next);
        applyThemePreference(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      mq.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    playArcadeSound('pop');
    const target: 'light' | 'dark' = isDarkResolved ? 'light' : 'dark';
    const systemActual: 'light' | 'dark' = systemIsDark ? 'dark' : 'light';
    const nextPref: ThemePreference = target === systemActual ? 'system' : target;
    setThemePref(nextPref);
    applyThemePreference(nextPref);
  }, [isDarkResolved, systemIsDark]);

  const handleToneModeChange = useCallback((m: ToneMode) => {
    setToneMode(m);
    persistToneMode(m);
  }, []);

  const triggerBurst = useCallback((x: number, y: number, emojis: string[]) => {
    const count = 8;
    const spawned: EmojiParticle[] = [];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const dist = 48 + Math.random() * 64;
      spawned.push({
        id: nextParticleId.current++,
        emoji: emojis[i % emojis.length] ?? '✨',
        x,
        y,
        dx: Math.round(Math.cos(angle) * dist),
        dy: Math.round(Math.sin(angle) * dist - 26),
        rot: Math.round((Math.random() - 0.5) * 70),
      });
    }
    setParticles((prev) => [...prev.slice(-32), ...spawned]);
    const spawnedIds = new Set(spawned.map((s) => s.id));
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !spawnedIds.has(p.id)));
    }, 820);
  }, []);

  const handleRecordPadClick = useCallback((padId: string) => {
    setPadClicks((prev) => {
      const next = { ...prev, [padId]: (prev[padId] ?? 0) + 1 };
      persistPadClicks(next);
      return next;
    });
  }, []);

  const handleQuizComplete = useCallback((score: number) => {
    setQuizScore(score);
    persistBestScore(score);
    setBestScore((prev) => (prev === null || score > prev ? score : prev));
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const openArchive = (tab: 'grammar' | 'dict' | 'translator') => {
    playArcadeSound('pop');
    setArchiveTab(tab);
    setArchiveOpen(true);
  };

  return (
    <div className="toy-page">
      {/* Compact Single-Row Top Bar */}
      <header className="toy-header">
        <div className="toy-header-inner">
          <a href="#playground" className="brand-lockup">
            <img
              src="./amilogo.png"
              alt="AmiStudy 阿米诺斯语小绿猫"
              width={38}
              height={38}
              className="brand-mascot"
            />
            <span className="brand-name">
              AmiStudy
              <span className="brand-tag">阿米语游乐场</span>
            </span>
          </a>

          <nav className="header-nav" aria-label="快速跳转">
            <div className="row header-nav-links">
              <a href="#playground" className="nb-btn nb-btn-sm">
                实时玩
              </a>
              <a href="#soundboard" className="nb-btn nb-btn-sm">
                语音墙
              </a>
              <a href="#quiz" className="nb-btn nb-btn-sm">
                极速考
              </a>
              <a href="#share" className="nb-btn nb-btn-sm">
                领证书
              </a>
            </div>

            <button
              type="button"
              className="nb-btn nb-btn-sm"
              data-tone="lilac"
              onClick={() => openArchive('dict')}
            >
              <BookMarked size={14} aria-hidden="true" />
              <span>隐藏菜单</span>
            </button>

            <button
              type="button"
              className="nb-btn nb-btn-sm"
              onClick={handleToggleTheme}
              aria-label={isDarkResolved ? '切换到浅色画纸模式' : '切换到暗黑霓虹模式'}
              title={isDarkResolved ? '浅色画纸模式' : '暗黑霓虹模式'}
            >
              <SunMoon size={16} aria-hidden="true" />
            </button>
          </nav>
        </div>
      </header>

      {/* Main Single-Page Playground Flow */}
      <main className="toy-main">
        {incomingSecret && (
          <SecretEnvelopeBanner
            secret={incomingSecret}
            onDismiss={() => {
              clearSecretFromUrl();
              setIncomingSecret(null);
            }}
            onReplyJump={() => {
              clearSecretFromUrl();
              setIncomingSecret(null);
              scrollToSection('share');
            }}
            onBurst={triggerBurst}
          />
        )}

        {/* 1. Hero 10s Main Course */}
        <HeroPlayground
          mode={toneMode}
          onModeChange={handleToneModeChange}
          onBurst={triggerBurst}
          onSendToCipher={(zh) => {
            setCipherText(zh);
            scrollToSection('share');
          }}
          onSendNicknameToCert={(name) => {
            setCertNickname(name);
            scrollToSection('share');
          }}
        />

        {/* 2. MyInstants 1-Min Candy Soundboard Wall */}
        <SoundboardWall
          mode={toneMode}
          clicks={padClicks}
          onRecordClick={handleRecordPadClick}
          onBurst={triggerBurst}
        />

        {/* 3. Fast 5-Question Turbo Quiz */}
        <TurboQuiz
          onQuizComplete={handleQuizComplete}
          onJumpToCert={() => scrollToSection('share')}
          onBurst={triggerBurst}
          bestScore={bestScore}
        />

        {/* 4. Viral Dessert: HD PNG Certificate + Secret Cipher Link */}
        <ShareStudio
          mode={toneMode}
          quizScore={quizScore}
          certNickname={certNickname}
          onCertNicknameChange={setCertNickname}
          cipherText={cipherText}
          onCipherTextChange={setCipherText}
          onPreviewSecret={(payload) => {
            setIncomingSecret(payload);
            requestAnimationFrame(() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          }}
          onBurst={triggerBurst}
        />
      </main>

      {/* 5. Footer Hidden Menu + Official Translator Repo Link */}
      <footer className="toy-footer">
        <div className="toy-footer-inner">
          <div className="stack-sm" style={{ gap: '0.25rem' }}>
            <div className="row">
              <img src="./amilogo.png" alt="" width={28} height={28} className="brand-mascot" />
              <strong style={{ fontSize: '0.96rem' }}>
                🚪 偷偷藏在角落的「隐藏菜单」· 献给真正上头的 5% 硬核玩家
              </strong>
            </div>
            <p className="text-xs text-muted">
              100% 纯前端静态运行（可直接部署上云） · 内置布津官方 331 核心词典 · 翻译逻辑 1:1 复刻自 AminoacTranslate
            </p>
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              data-tone="yellow"
              onClick={() => openArchive('grammar')}
            >
              📖 正经语法书
            </button>
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              data-tone="sky"
              onClick={() => openArchive('dict')}
            >
              📚 331 完整词典
            </button>
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              data-tone="mint"
              onClick={() => openArchive('translator')}
            >
              🔁 完整双向翻译器
            </button>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="nb-btn nb-btn-sm"
              data-tone="dark"
            >
              <span>GitHub · AminoacTranslate</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      {/* Hidden Hardcore Archive Native <dialog> */}
      <HardcoreArchiveDialog
        open={archiveOpen}
        initialTab={archiveTab}
        onClose={() => setArchiveOpen(false)}
      />

      {/* Global Emoji Particle Burst Layer */}
      <ParticleLayer particles={particles} />
    </div>
  );
}

export default App;
