import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useTheme } from '@/app/store/useTheme';
import { getThemePalette, type ResolvedThemePalette } from './themeColors';

export interface CanvasDrawContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  palette: ResolvedThemePalette;
}

export interface CanvasPointerPos {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface InteractiveCanvasProps {
  height?: number;
  className?: string;
  ariaLabel: string;
  draw: (context: CanvasDrawContext) => void;
  onPointerMove?: (pos: CanvasPointerPos) => void;
  onPointerDown?: (pos: CanvasPointerPos) => void;
  onPointerUp?: () => void;
  onPointerLeave?: () => void;
}

export function InteractiveCanvas({
  height = 280,
  className = '',
  ariaLabel,
  draw,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
}: InteractiveCanvasProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(600);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(240, Math.floor(el.clientWidth));
      setWidth(next);
    };

    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const palette = getThemePalette();
    draw({ ctx, width, height, palette });
  }, [draw, height, theme, width]);

  const toPointerPos = (e: PointerEvent<HTMLCanvasElement>): CanvasPointerPos => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
  };

  return (
    <div ref={containerRef} className={`w-full ${className}`}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        style={{ width: `${width}px`, height: `${height}px` }}
        className="block rounded-lg"
        onPointerMove={onPointerMove ? (e) => onPointerMove(toPointerPos(e)) : undefined}
        onPointerDown={onPointerDown ? (e) => onPointerDown(toPointerPos(e)) : undefined}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
      />
    </div>
  );
}
