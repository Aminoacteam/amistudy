import { useMemo, useState } from 'react';
import { ArrowRight, Flame, RotateCcw, Trophy, Volume2 } from 'lucide-react';
import { getCertRank, QUIZ_POOL } from '../data/toyData';
import { playArcadeSound, speakAminoac, speakChinese } from '../engine/audio';

interface TurboQuizProps {
  onQuizComplete: (score: number, total: number) => void;
  onJumpToCert: () => void;
  onBurst: (x: number, y: number, emojis: string[]) => void;
  bestScore: number | null;
}

export function TurboQuiz({
  onQuizComplete,
  onJumpToCert,
  onBurst,
  bestScore,
}: TurboQuizProps) {
  const [roundSeed, setRoundSeed] = useState(0);
  const [idx, setIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const questions = useMemo(() => {
    // Rotate starting slice slightly on replay so bonus question q6 shows up!
    const pool = [...QUIZ_POOL];
    if (roundSeed > 0) {
      const shift = roundSeed % pool.length;
      const rotated = [...pool.slice(shift), ...pool.slice(0, shift)];
      return rotated.slice(0, 5);
    }
    return pool.slice(0, 5);
  }, [roundSeed]);

  const currentQ = questions[idx];
  const answered = pickedOption !== null;
  const chosenOpt = answered ? currentQ.options[pickedOption] : null;
  const finalRank = getCertRank(score);

  const handlePick = (optIdx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (answered) return;
    setPickedOption(optIdx);
    const ok = currentQ.options[optIdx].isCorrect;
    if (ok) {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      playArcadeSound('correct');
      onBurst(e.clientX, e.clientY, ['🎉', '🔥', '💯', '⭐']);
    } else {
      setStreak(0);
      playArcadeSound('wrong');
      onBurst(e.clientX, e.clientY, ['🤣', '💨', '❓']);
    }
  };

  const handleNext = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (idx + 1 >= questions.length) {
      setFinished(true);
      onQuizComplete(score, questions.length);
      playArcadeSound('fanfare');
      onBurst(e.clientX, e.clientY, ['🏆', '🎊', '⭐', '🐱', '🔥']);
    } else {
      playArcadeSound('pop');
      setIdx((i) => i + 1);
      setPickedOption(null);
    }
  };

  const handleRestart = () => {
    playArcadeSound('boing');
    setRoundSeed((s) => s + 1);
    setIdx(0);
    setPickedOption(null);
    setScore(0);
    setStreak(0);
    setFinished(false);
  };

  return (
    <section id="quiz" className="toy-section stack-md" aria-label="极速小测验闯关">
      <div className="section-head">
        <div>
          <span className="nb-sticker" data-color="sky">
            🎯 轻量闯关 · 5 题 40 秒通关
          </span>
          <h2 className="section-title">极速阿米语段位摸底考</h2>
          <p className="section-sub">
            答完 5 道爆笑小题，立刻解锁你的「阿米诺斯语 X 级」官方认证证书！
          </p>
        </div>

        <div className="row-wrap">
          {bestScore !== null && (
            <span className="nb-sticker" data-color="mint">
              <Trophy size={14} aria-hidden="true" />
              <span>历史最高 {bestScore} / 5</span>
            </span>
          )}
          {streak >= 2 && !finished && (
            <span className="nb-sticker" data-color="coral">
              <Flame size={14} aria-hidden="true" />
              <span>{streak} 连击中!</span>
            </span>
          )}
        </div>
      </div>

      {finished ? (
        <div
          className="nb-card nb-card-lg nb-card-candy stack-md"
          style={{ backgroundColor: finalRank.badgeColor }}
        >
          <div className="between row-wrap">
            <span className="nb-sticker" data-color="yellow">
              🎉 闯关完成 · 得分 {score} / {questions.length}
            </span>
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              onClick={handleRestart}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>换题再冲一次</span>
            </button>
          </div>

          <div>
            <div className="text-sm" style={{ fontWeight: 900, color: '#111' }}>
              系统连夜为你评定为：
            </div>
            <h3 style={{ fontSize: 'clamp(1.6rem, 1.2rem + 1.5vw, 2.3rem)', marginBlockStart: '0.25rem', color: '#111' }}>
              {finalRank.level} · {finalRank.title}
            </h3>
            <p style={{ fontSize: '1rem', fontWeight: 700, marginBlockStart: '0.45rem', color: '#111' }}>
              {finalRank.comment}
            </p>
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="nb-btn nb-btn-lg"
              data-tone="dark"
              onClick={onJumpToCert}
            >
              <Trophy size={18} aria-hidden="true" />
              <span>去领我的「{finalRank.level}」高清证书 PNG →</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="nb-card nb-card-lg stack-md">
          {/* Progress Pips */}
          <div className="between row-wrap">
            <span className="nb-sticker" data-color="yellow">
              {currentQ.badge}
            </span>
            <div className="row" aria-label={`进度 第 ${idx + 1} 题，共 ${questions.length} 题`}>
              {questions.map((q, i) => (
                <span
                  key={q.id}
                  style={{
                    display: 'inline-block',
                    inlineSize: i === idx ? '1.8rem' : '0.75rem',
                    blockSize: '0.75rem',
                    borderRadius: '999px',
                    border: '2px solid var(--border)',
                    backgroundColor:
                      i < idx
                        ? 'var(--candy-mint)'
                        : i === idx
                          ? 'var(--candy-yellow)'
                          : 'var(--card-2)',
                    transition: 'inline-size 0.15s ease',
                  }}
                />
              ))}
              <span className="mono text-xs" style={{ fontWeight: 900, marginInlineStart: '0.35rem' }}>
                {idx + 1}/{questions.length}
              </span>
            </div>
          </div>

          {/* Question Prompt + Giant Highlight */}
          <div className="stack-sm">
            <p style={{ fontSize: '1.08rem', fontWeight: 800 }}>{currentQ.prompt}</p>
            {currentQ.highlight && (
              <div
                className="between row-wrap"
                style={{
                  padding: '0.85rem 1.1rem',
                  backgroundColor: 'var(--card-2)',
                  border: '2.5px solid var(--border)',
                  borderRadius: 'var(--radius)',
                }}
              >
                <span
                  className="mono"
                  style={{ fontSize: 'clamp(1.3rem, 1rem + 1vw, 1.85rem)', fontWeight: 900 }}
                >
                  {currentQ.highlight}
                </span>
                {currentQ.highlightSpeakable && (
                  <button
                    type="button"
                    className="nb-btn nb-btn-sm"
                    data-tone="mint"
                    onClick={() => {
                      if (currentQ.highlightSpeakable!.isChinese) {
                        speakChinese(currentQ.highlightSpeakable!.text);
                      } else {
                        speakAminoac(currentQ.highlightSpeakable!.text, 'normal');
                      }
                    }}
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    <span>听一听</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 4 Chunky Answer Buttons */}
          <div className="quiz-options-grid">
            {currentQ.options.map((opt, optIdx) => {
              let state: 'correct' | 'wrong' | undefined;
              if (answered) {
                if (opt.isCorrect) state = 'correct';
                else if (pickedOption === optIdx) state = 'wrong';
              }
              return (
                <button
                  key={opt.label}
                  type="button"
                  className="quiz-option-btn"
                  data-state={state}
                  disabled={answered}
                  onClick={(e) => handlePick(optIdx, e)}
                >
                  <span style={{ fontSize: '1.02rem', fontWeight: 900 }}>
                    {String.fromCharCode(65 + optIdx)}. {opt.label}
                  </span>
                  {answered && opt.sub && (
                    <span className="text-xs" style={{ fontWeight: 700, opacity: 0.9 }}>
                      {opt.sub}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Roast or Praise Feedback */}
          {answered && chosenOpt && (
            <div
              className="between row-wrap"
              style={{
                padding: '0.9rem 1.1rem',
                border: '3px solid #111111',
                borderRadius: 'var(--radius)',
                backgroundColor: chosenOpt.isCorrect
                  ? 'var(--candy-mint)'
                  : 'var(--candy-yellow)',
                color: '#111111',
                boxShadow: '4px 4px 0 #111111',
              }}
              aria-live="polite"
            >
              <div className="stack-sm" style={{ gap: '0.2rem', flex: '1 1 16rem' }}>
                <strong style={{ fontSize: '1rem' }}>
                  {chosenOpt.isCorrect ? `🎉 ${currentQ.praise}` : `🤣 ${currentQ.roast}`}
                </strong>
                <span className="text-xs" style={{ fontWeight: 700 }}>
                  规则小抄：{currentQ.explain}
                </span>
              </div>
              <button
                type="button"
                className="nb-btn"
                data-tone="dark"
                onClick={handleNext}
              >
                <span>{idx + 1 >= questions.length ? '看成绩领证书' : '下一题'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
