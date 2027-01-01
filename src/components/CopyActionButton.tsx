import { useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { playArcadeSound } from '../engine/audio';

interface CopyActionButtonProps {
  textToCopy: string;
  label: string;
  copiedLabel?: string;
  tone?: 'yellow' | 'mint' | 'pink' | 'sky' | 'orange' | 'lilac' | 'coral' | 'dark';
  size?: 'sm' | 'md';
}

let lastAnnouncement = '';

function legacyCopy(text: string): boolean {
  const prevFocus = document.activeElement as HTMLElement | null;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;inset-block-start:0;opacity:0;';
  document.body.append(ta);
  ta.select();
  try {
    return document.execCommand('copy');
  } finally {
    ta.remove();
    prevFocus?.focus({ preventScroll: true });
  }
}

export function CopyActionButton({
  textToCopy,
  label,
  copiedLabel = '已复制!',
  tone,
  size = 'sm',
}: CopyActionButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [liveMsg, setLiveMsg] = useState('');
  const timerRef = useRef<number | null>(null);

  const handleCopy = async () => {
    if (!textToCopy) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);

    let ok = false;
    try {
      await navigator.clipboard.writeText(textToCopy);
      ok = true;
    } catch {
      ok = legacyCopy(textToCopy);
    }

    playArcadeSound(ok ? 'bling' : 'wrong');
    setStatus(ok ? 'copied' : 'failed');
    let msg = ok ? copiedLabel : '复制失败';
    if (msg === lastAnnouncement) msg += '\u00A0';
    lastAnnouncement = msg;
    setLiveMsg(msg);

    timerRef.current = window.setTimeout(() => {
      setStatus('idle');
      setLiveMsg('');
    }, 2000);
  };

  return (
    <span className="copy-wrap">
      <button
        type="button"
        className={size === 'sm' ? 'nb-btn nb-btn-sm' : 'nb-btn'}
        data-tone={tone}
        onClick={handleCopy}
      >
        {status === 'copied' ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
        <span>{status === 'copied' ? copiedLabel : label}</span>
      </button>
      <span
        className="copy-status-pill"
        role="status"
        data-visible={status !== 'idle'}
      >
        {liveMsg}
      </span>
    </span>
  );
}
