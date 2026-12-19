import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ControlIcon } from './ControlIcon';
import { TreeMode } from '../types';
import { createPortal } from 'react-dom';
import './FireworksButton.css';

interface TrailPoint {
  x: number;
  y: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  secondaryColor: string;
  size: number;
  life: number;
  maxLife: number;
  history: TrailPoint[];
  twinklePhase: number;
  gravity: number;
  drag: number;
}

interface Firework {
  x: number;
  y: number;
  vx: number;
  targetY: number;
  palette: [string, string];
  style: 'willow' | 'chrysanthemum' | 'heart';
  history: TrailPoint[];
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  history: TrailPoint[];
}

// Luxury Black-Gold & Christmas Palettes
const LUXURY_PALETTES: [string, string][] = [
  ['#FFD700', '#FFF8DC'], // Champagne Gold & Cream
  ['#F5C77E', '#FFEAC2'], // Warm Amber Gold
  ['#FFB7B2', '#FFF0F5'], // Rose Gold & Blush
  ['#FF4D4D', '#FFD700'], // Velvet Crimson & Gold
  ['#7FFFD4', '#FFF8DC'], // Aurora Mint & Starlight
  ['#FFFDF5', '#D4AF37'], // Diamond White & Gold
];

interface FireworksButtonProps {
  mode: TreeMode;
  durationMinutes?: number;
  specialBurstSignal?: number; // Increments when gesture/button triggers heart & meteor shower
  onActiveChange?: (isActive: boolean) => void;
}

export const FireworksButton: React.FC<FireworksButtonProps> = ({
  mode,
  durationMinutes = 5,
  specialBurstSignal = 0,
  onActiveChange,
}) => {
  const [isActive, setIsActive] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fireworksRef = useRef<Firework[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const meteorsRef = useRef<ShootingStar[]>([]);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const isAnimatingRef = useRef(false);
  const isActiveRef = useRef(false);
  const intervalRef = useRef<number | undefined>(undefined);
  const fireworkIntervalRef = useRef<number | undefined>(undefined);

  const explodeFirework = useCallback((fw: Firework) => {
    const isHeart = fw.style === 'heart';
    const isWillow = fw.style === 'willow';
    const count = isHeart ? 96 : isWillow ? 88 : 76;

    for (let i = 0; i < count; i++) {
      let vx = 0;
      let vy = 0;

      if (isHeart) {
        // Parametric heart curve explosion
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        );
        const scale = 0.24 + (Math.random() - 0.5) * 0.025;
        vx = hx * scale;
        vy = hy * scale;
      } else {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
        const speed = isWillow ? 1.8 + Math.random() * 4.2 : 2.2 + Math.random() * 4.8;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
      }

      const life = isWillow ? 78 + Math.random() * 38 : 56 + Math.random() * 32;

      particlesRef.current.push({
        x: fw.x,
        y: fw.y,
        vx,
        vy,
        color: i % 3 === 0 ? fw.palette[1] : fw.palette[0],
        secondaryColor: fw.palette[1],
        size: isWillow ? 1.6 + Math.random() * 1.8 : 1.8 + Math.random() * 2.2,
        life,
        maxLife: life,
        history: [],
        twinklePhase: Math.random() * Math.PI * 2,
        gravity: isWillow ? 0.055 : 0.085,
        drag: isWillow ? 0.978 : 0.972,
      });
    }
  }, []);

  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      isAnimatingRef.current = false;
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Update & Draw Rising Fireworks with Golden Tail
    fireworksRef.current = fireworksRef.current.filter((fw) => {
      fw.history.push({ x: fw.x, y: fw.y });
      if (fw.history.length > 8) fw.history.shift();

      fw.x += fw.vx;
      fw.y -= 8.5;

      if (fw.y <= fw.targetY) {
        explodeFirework(fw);
        return false;
      }

      // Draw rising tail
      if (fw.history.length > 1) {
        ctx.beginPath();
        ctx.moveTo(fw.history[0].x, fw.history[0].y);
        for (let i = 1; i < fw.history.length; i++) {
          ctx.lineTo(fw.history[i].x, fw.history[i].y);
        }
        ctx.strokeStyle = fw.palette[0];
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 0.7;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(fw.x, fw.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF0';
      ctx.fill();

      return true;
    });

    // 2. Update & Draw Willow / Starburst Particles
    particlesRef.current = particlesRef.current.filter((p) => {
      p.history.push({ x: p.x, y: p.y });
      if (p.history.length > 7) p.history.shift();

      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.life -= 1;

      if (p.life <= 0) return false;

      const progress = p.life / p.maxLife;
      const isTwinkling = progress < 0.42 && Math.sin(p.life * 0.85 + p.twinklePhase) > 0.15;
      const alpha = isTwinkling ? Math.min(1, progress * 1.6) : progress;

      // Silky drooping trail
      if (p.history.length > 1) {
        ctx.beginPath();
        ctx.moveTo(p.history[0].x, p.history[0].y);
        for (let i = 1; i < p.history.length; i++) {
          ctx.lineTo(p.history[i].x, p.history[i].y);
        }
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.75;
        ctx.globalAlpha = alpha * 0.45;
        ctx.stroke();
      }

      // Glowing spark head
      ctx.beginPath();
      ctx.arc(p.x, p.y, isTwinkling ? p.size * 1.15 : p.size * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = isTwinkling ? '#FFFFFF' : p.color;
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;

      return true;
    });

    // 3. Update & Draw Golden Shooting Stars (Meteors)
    meteorsRef.current = meteorsRef.current.filter((m) => {
      m.history.push({ x: m.x, y: m.y });
      if (m.history.length > 16) m.history.shift();

      m.x += m.vx;
      m.y += m.vy;
      m.life -= 1;

      if (m.life <= 0) return false;

      const alpha = m.life / m.maxLife;
      if (m.history.length > 1) {
        const grad = ctx.createLinearGradient(
          m.history[0].x,
          m.history[0].y,
          m.x,
          m.y
        );
        grad.addColorStop(0, 'rgba(212, 175, 55, 0)');
        grad.addColorStop(1, `rgba(255, 248, 220, ${alpha})`);
        ctx.beginPath();
        ctx.moveTo(m.history[0].x, m.history[0].y);
        for (let i = 1; i < m.history.length; i++) {
          ctx.lineTo(m.history[i].x, m.history[i].y);
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF5';
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
      return true;
    });

    if (
      isActiveRef.current ||
      fireworksRef.current.length > 0 ||
      particlesRef.current.length > 0 ||
      meteorsRef.current.length > 0
    ) {
      animationFrameRef.current = requestAnimationFrame(animate);
    } else {
      isAnimatingRef.current = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [explodeFirework]);

  const ensureLoopRunning = useCallback(() => {
    if (!isAnimatingRef.current) {
      isAnimatingRef.current = true;
      animationFrameRef.current = requestAnimationFrame(animate);
    }
  }, [animate]);

  const createFirework = useCallback(
    (forcedStyle?: 'willow' | 'chrysanthemum' | 'heart', forcedX?: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const styles: ('willow' | 'chrysanthemum' | 'heart')[] = [
        'willow',
        'willow',
        'chrysanthemum',
        'heart',
      ];
      const style = forcedStyle || styles[Math.floor(Math.random() * styles.length)];
      const palette =
        style === 'heart'
          ? (['#FF6B81', '#FFD700'] as [string, string])
          : LUXURY_PALETTES[Math.floor(Math.random() * LUXURY_PALETTES.length)];

      fireworksRef.current.push({
        x: forcedX ?? canvas.width * (0.12 + Math.random() * 0.76),
        y: canvas.height,
        vx: (Math.random() - 0.5) * 1.2,
        targetY: 90 + Math.random() * (canvas.height * 0.32),
        palette,
        style,
        history: [],
      });

      ensureLoopRunning();
    },
    [ensureLoopRunning]
  );

  // Trigger Heart Firework + Golden Meteor Shower on specialBurstSignal (e.g. Pinch / Heart Gesture!)
  useEffect(() => {
    if (specialBurstSignal <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Center heart firework + 2 flanking golden willows
    createFirework('heart', canvas.width * 0.5);
    setTimeout(() => createFirework('willow', canvas.width * 0.28), 180);
    setTimeout(() => createFirework('willow', canvas.width * 0.72), 260);

    // 7 golden shooting stars streaking across the top sky
    for (let i = 0; i < 7; i++) {
      setTimeout(() => {
        meteorsRef.current.push({
          x: Math.random() * canvas.width * 0.7,
          y: 30 + Math.random() * (canvas.height * 0.25),
          vx: 9 + Math.random() * 5,
          vy: 3.5 + Math.random() * 2.5,
          life: 48,
          maxLife: 48,
          history: [],
        });
        ensureLoopRunning();
      }, i * 130);
    }
  }, [specialBurstSignal, createFirework, ensureLoopRunning]);

  const stopFireworks = useCallback(() => {
    setIsActive(false);
    isActiveRef.current = false;
    setTimeRemaining(0);
    onActiveChange?.(false);

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = undefined;
    }
    if (fireworkIntervalRef.current) {
      clearInterval(fireworkIntervalRef.current);
      fireworkIntervalRef.current = undefined;
    }
  }, [onActiveChange]);

  const handleClick = useCallback(() => {
    if (isActiveRef.current) {
      stopFireworks();
    } else {
      setIsActive(true);
      isActiveRef.current = true;
      const totalSeconds = durationMinutes * 60;
      setTimeRemaining(totalSeconds);
      onActiveChange?.(true);

      intervalRef.current = window.setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            stopFireworks();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      createFirework('willow');
      setTimeout(() => createFirework('heart'), 300);

      fireworkIntervalRef.current = window.setInterval(() => {
        const burstCount = 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < burstCount; i++) {
          setTimeout(() => createFirework(), i * 220);
        }
        // Occasional shooting star
        if (Math.random() > 0.65 && canvasRef.current) {
          meteorsRef.current.push({
            x: Math.random() * canvasRef.current.width * 0.65,
            y: 35 + Math.random() * 140,
            vx: 10 + Math.random() * 4,
            vy: 3.5 + Math.random() * 2,
            life: 44,
            maxLife: 44,
            history: [],
          });
        }
      }, 850);
    }
  }, [durationMinutes, createFirework, stopFireworks, onActiveChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateCanvasSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, []);

  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (fireworkIntervalRef.current) clearInterval(fireworkIntervalRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <>
      {(mode === TreeMode.FORMED || isActive) && (
        <button
          aria-pressed={isActive}
          onClick={handleClick}
          className={`fireworks-button ${isActive ? 'active' : ''}`}
          title={isActive ? '停止烟花' : '点亮香槟金烟花秀'}
        >
          {isActive ? (
            <div className="button-content">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="pause-icon">
                <rect x="6" y="4" width="4" height="16" fill="currentColor" rx="1" />
                <rect x="14" y="4" width="4" height="16" fill="currentColor" rx="1" />
              </svg>
              <div className="countdown-text">{formatTime(timeRemaining)}</div>
            </div>
          ) : (
            <div className="button-content">
              <ControlIcon name="fireworks" />
              <span className="text-xl leading-none">🎆</span>
              <span className="text-[10px] font-serif font-bold tracking-wider">烟花</span>
            </div>
          )}
        </button>
      )}

      {/* Canvas always mounted so gesture heart/meteor bursts work in any mode */}
      {createPortal(<canvas ref={canvasRef} className="fireworks-canvas" />, document.body)}
    </>
  );
};
