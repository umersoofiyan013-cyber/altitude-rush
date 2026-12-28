import React, { useEffect, useRef } from 'react';

interface SprinklePiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vrot: number;
  shape: 'rect' | 'dot' | 'star';
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
}

interface AreaSprinklersProps {
  burstKey: string;
  accent: string;
  palette?: string[];
}

function drawStar(ctx: CanvasRenderingContext2D, r: number): void {
  const spikes = 4;
  const inner = r * 0.42;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? r : inner;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export const AreaSprinklers: React.FC<AreaSprinklersProps> = ({
  burstKey,
  accent,
  palette,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const colors =
      palette && palette.length > 0
        ? palette
        : [accent, '#fde047', '#ffffff', '#38bdf8', '#fb7185', '#a78bfa'];

    const pieces: SprinklePiece[] = [];
    const shapes: SprinklePiece['shape'][] = ['rect', 'rect', 'dot', 'star'];

    const spawnSprinkler = (
      ox: number,
      oy: number,
      baseAngle: number,
      spread: number,
      minSpeed: number,
      maxSpeed: number,
      count: number
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = baseAngle + (Math.random() - 0.5) * spread;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        const size = shape === 'star' ? 6 + Math.random() * 6 : 4 + Math.random() * 5;
        const maxLife = 2.0 + Math.random() * 1.4;
        pieces.push({
          x: ox + (Math.random() - 0.5) * 18,
          y: oy + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size,
          w: size * (1.2 + Math.random() * 0.9),
          h: size * (0.42 + Math.random() * 0.28),
          color: colors[Math.floor(Math.random() * colors.length)],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 11,
          shape,
          gravity: 340 + Math.random() * 180,
          drag: 0.985 - Math.random() * 0.01,
          life: 0,
          maxLife,
        });
      }
    };

    // Wave 1: Side sprinklers blasting inward and upward like confetti cannons
    spawnSprinkler(0, height * 0.55, -0.58, 0.7, 360, 780, 32);
    spawnSprinkler(width, height * 0.55, -Math.PI + 0.58, 0.7, 360, 780, 32);

    // Top shower sprinklers raining bright sparkles downward
    for (let i = 0; i < 42; i++) {
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const size = shape === 'star' ? 6 + Math.random() * 6 : 4 + Math.random() * 5;
      pieces.push({
        x: Math.random() * width,
        y: -16 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 140,
        vy: 140 + Math.random() * 260,
        size,
        w: size * (1.2 + Math.random() * 0.8),
        h: size * 0.45,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        shape,
        gravity: 220 + Math.random() * 130,
        drag: 0.992,
        life: 0,
        maxLife: 2.3 + Math.random() * 1.1,
      });
    }

    let secondWaveFired = false;
    let elapsed = 0;
    let lastTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Wave 2: Quick top-corner follow-up sprinkle pop
      if (!secondWaveFired && elapsed >= 0.35) {
        secondWaveFired = true;
        spawnSprinkler(width * 0.14, -10, Math.PI * 0.38, 0.65, 180, 440, 20);
        spawnSprinkler(width * 0.86, -10, Math.PI * 0.62, 0.65, 180, 440, 20);
      }

      ctx.clearRect(0, 0, width, height);

      let alive = 0;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        alive++;

        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        const fadeT = p.life / p.maxLife;
        const alpha = fadeT > 0.65 ? Math.max(0, 1 - (fadeT - 0.65) / 0.35) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          const flutter = 0.45 + 0.55 * Math.abs(Math.cos(p.rot * 1.4));
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5 * flutter, p.w, p.h * flutter);
        } else if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawStar(ctx, p.size);
        }
        ctx.restore();
      }

      if (alive > 0 && elapsed < 3.6) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [burstKey, accent, palette]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[29] h-full w-full"
    />
  );
};
