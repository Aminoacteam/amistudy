import { useEffect, useMemo, useRef, useState } from 'react';
import { Clapperboard, SkipForward, X } from 'lucide-react';
import { playArcadeSound, stopSpeech } from '../engine/audio';

interface RealVoiceVideoDialogProps {
  open: boolean;
  onClose: () => void;
}

interface VideoEntry {
  id: string;
  fileName: string;
  title: string;
  badge: string;
  src: string;
  width: number;
  height: number;
}

// Auto-discover all videos placed inside src/video/ (pure static Vite bundle)
const VIDEO_MODULES = import.meta.glob<string>('../video/*.{mp4,webm,mov}', {
  eager: true,
  import: 'default',
});

const VIDEO_META: Record<
  string,
  { title: string; badge: string; width: number; height: number; order: number }
> = {
  'realtime.mp4': {
    title: '真人示范 1 · 经典原声',
    badge: '竖屏 · 23s',
    width: 1080,
    height: 1920,
    order: 1,
  },
  'realtime1.mp4': {
    title: '真人示范 2 · 现场名场面',
    badge: '横屏 · 30s',
    width: 982,
    height: 480,
    order: 2,
  },
  'realtime2.mp4': {
    title: '真人示范 3 · 灵魂暴击',
    badge: '横屏 · 3s',
    width: 982,
    height: 480,
    order: 3,
  },
};

export function RealVoiceVideoDialog({ open, onClose }: RealVoiceVideoDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const videos = useMemo<VideoEntry[]>(() => {
    return Object.entries(VIDEO_MODULES)
      .map(([path, src], idx) => {
        const fileName = path.split('/').pop() ?? `video-${idx + 1}.mp4`;
        const meta = VIDEO_META[fileName];
        return {
          id: fileName,
          fileName,
          title: meta?.title ?? `真人示范 ${idx + 1} (${fileName})`,
          badge: meta?.badge ?? 'MP4',
          src,
          width: meta?.width ?? 982,
          height: meta?.height ?? 540,
          order: meta?.order ?? 100 + idx,
        };
      })
      .sort((a, b) => a.order - b.order || a.fileName.localeCompare(b.fileName));
  }, []);

  const [activeIdx, setActiveIdx] = useState(0);
  const activeVideo = videos[activeIdx] ?? null;

  // Open / close native modal dialog and pause media on close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      stopSpeech();
      if (!dialog.open) dialog.showModal();
    } else {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }
      if (dialog.open) dialog.close();
    }
  }, [open]);

  // Play immediately once modal opens or user switches clips
  useEffect(() => {
    if (!open || !activeVideo) return;
    const vid = videoRef.current;
    if (!vid) return;

    vid.currentTime = 0;
    const playPromise = vid.play();
    if (playPromise) {
      void playPromise.catch(() => {
        // Native controls remain visible if browser blocks unmuted playback
      });
    }
  }, [open, activeVideo]);

  // Safari fallback for <dialog closedby="any"> light-dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleClose = () => {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    onClose();
  };

  const handleNext = () => {
    if (videos.length <= 1) return;
    playArcadeSound('pop', 0.45);
    setActiveIdx((i) => (i + 1) % videos.length);
  };

  return (
    <dialog
      ref={dialogRef}
      className="video-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="real-voice-dialog-title"
      onClose={() => {
        if (videoRef.current) {
          videoRef.current.pause();
          videoRef.current.currentTime = 0;
        }
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="archive-header" style={{ backgroundColor: 'var(--candy-coral)' }}>
        <div className="row">
          <Clapperboard size={20} aria-hidden="true" />
          <div>
            <h2 id="real-voice-dialog-title" style={{ fontSize: '1.1rem', fontWeight: 900 }}>
              🎬 真人阿米诺斯语发音示范
            </h2>
            <div className="text-xs" style={{ fontWeight: 700 }}>
              点击底部按钮可切换 `/src/video/` 中的全部 {videos.length} 段真人原声视频
            </div>
          </div>
        </div>
        <button
          type="button"
          className="nb-btn nb-btn-sm"
          onClick={handleClose}
          aria-label="关闭真人发音视频窗口"
        >
          <X size={16} aria-hidden="true" />
          <span>关闭</span>
        </button>
      </div>

      <div className="archive-body stack-md">
        {open && activeVideo ? (
          <>
            <div className="video-stage">
              <video
                key={activeVideo.id}
                ref={videoRef}
                className="video-player"
                src={activeVideo.src}
                width={activeVideo.width}
                height={activeVideo.height}
                controls
                playsInline
                preload="metadata"
              />
            </div>

            <div className="between row-wrap">
              <div className="row-wrap" role="group" aria-label="切换真人发音示范视频">
                {videos.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    className="nb-btn nb-btn-sm"
                    aria-pressed={idx === activeIdx}
                    onClick={() => {
                      playArcadeSound('pop', 0.45);
                      setActiveIdx(idx);
                    }}
                  >
                    <span>{v.title}</span>
                    <span className="text-xs" style={{ opacity: 0.8 }}>
                      ({v.badge})
                    </span>
                  </button>
                ))}
              </div>

              {videos.length > 1 && (
                <button
                  type="button"
                  className="nb-btn nb-btn-sm"
                  data-tone="mint"
                  onClick={handleNext}
                >
                  <SkipForward size={14} aria-hidden="true" />
                  <span>下一条</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">未在 `src/video/` 中检测到视频文件。</p>
        )}
      </div>
    </dialog>
  );
}
