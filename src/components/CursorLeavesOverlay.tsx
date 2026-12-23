import React, { useEffect, useRef } from 'react';

interface LeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  swayPhase: number;
  swaySpeed: number;
  alpha: number;
  life: number;
  maxLife: number;
  hue: string;
}

const LEAF_COLORS = ['#86e88f', '#b2f09a', '#64c97d', '#d2f7be', '#52ad6b'];

/**
 * Ultra-lightweight 120fps Cursor-Following Tiny Falling Leaves Overlay
 * - Zero React re-renders (pure Canvas 2D + rAF)
 * - Hand-crafted botanical leaf silhouette with midrib vein
 * - Respects prefers-reduced-motion & skips on touch-only devices
 */
export const CursorLeavesOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const leaves: LeafParticle[] = [];
    let lastX = -999;
    let lastY = -999;
    let lastSpawn = 0;

    const spawnLeaf = (x: number, y: number, dx: number, dy: number) => {
      if (leaves.length >= 42) leaves.shift();
      leaves.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: dx * 0.08 + (Math.random() - 0.5) * 28,
        vy: 30 + Math.random() * 38 + Math.max(0, dy * 0.04),
        size: 5 + Math.random() * 5.2,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 3.8,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 2.2 + Math.random() * 2.0,
        alpha: 0.72 + Math.random() * 0.24,
        life: 0,
        maxLife: 1.45 + Math.random() * 1.15,
        hue: LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)],
      });
    };

    const onMove = (e: MouseEvent) => {
      const now = performance.now();
      const dx = lastX > -900 ? e.clientX - lastX : 0;
      const dy = lastY > -900 ? e.clientY - lastY : 0;
      const dist = Math.hypot(dx, dy);
      if (dist > 14 && now - lastSpawn > 48) {
        lastSpawn = now;
        spawnLeaf(e.clientX, e.clientY, dx, dy);
      }
      lastX = e.clientX;
      lastY = e.clientY;
    };
    window.addEventListener('mousemove', onMove, { passive: true });

    let raf = 0;
    let prev = performance.now();

    const drawLeaf = (l: LeafParticle, fade: number) => {
      const s = l.size;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      // Slight 3D tumble squash
      ctx.scale(1, 0.52 + 0.48 * Math.abs(Math.cos(l.swayPhase * 1.3)));
      ctx.globalAlpha = l.alpha * fade;

      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.85, -s * 0.35, s * 0.75, s * 0.55, 0, s);
      ctx.bezierCurveTo(-s * 0.75, s * 0.55, -s * 0.85, -s * 0.35, 0, -s);
      ctx.fillStyle = l.hue;
      ctx.fill();

      // Delicate translucent center midrib vein
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.72);
      ctx.lineTo(0, s * 0.82);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.restore();
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = leaves.length - 1; i >= 0; i--) {
        const l = leaves[i];
        l.life += dt;
        if (l.life >= l.maxLife) {
          leaves.splice(i, 1);
          continue;
        }
        l.swayPhase += l.swaySpeed * dt;
        l.x += (l.vx + Math.sin(l.swayPhase) * 26) * dt;
        l.y += l.vy * dt;
        l.vx *= 0.985;
        l.rot += l.vRot * dt;

        const t = l.life / l.maxLife;
        const fade = t < 0.14 ? t / 0.14 : Math.pow(1 - (t - 0.14) / 0.86, 1.35);
        drawLeaf(l, fade);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] h-full w-full"
    />
  );
};
