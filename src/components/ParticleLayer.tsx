import type { CSSProperties } from 'react';

export interface EmojiParticle {
  id: number;
  emoji: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
}

interface ParticleLayerProps {
  particles: EmojiParticle[];
}

export function ParticleLayer({ particles }: ParticleLayerProps) {
  if (particles.length === 0) return null;
  return (
    <div className="particle-layer" aria-hidden="true">
      {particles.map((p) => {
        const style: CSSProperties & Record<string, string> = {
          left: `${p.x}px`,
          top: `${p.y}px`,
          '--dx': `${p.dx}px`,
          '--dy': `${p.dy}px`,
          '--rot': `${p.rot}deg`,
        };
        return (
          <span key={p.id} className="burst-emoji" style={style}>
            {p.emoji}
          </span>
        );
      })}
    </div>
  );
}
