import { useCallback, useMemo, useState } from 'react';
import {
  InteractiveCanvas,
  type CanvasDrawContext,
  type CanvasPointerPos,
} from './InteractiveCanvas';
import { resolveColorToken } from './themeColors';

export interface PlotPoint {
  x: number;
  y: number;
}

export interface PlotSeries {
  id: string;
  label: string;
  points: readonly PlotPoint[];
  color?: string;
  dashed?: boolean;
  lineWidth?: number;
}

export interface PlotMarker {
  x: number;
  y: number;
  label?: string;
  color?: string;
  radius?: number;
}

export interface PlotReferenceLine {
  axis: 'x' | 'y';
  value: number;
  label?: string;
  color?: string;
}

export interface Plot2DProps {
  title?: string;
  xLabel: string;
  yLabel: string;
  series: readonly PlotSeries[];
  markers?: readonly PlotMarker[];
  referenceLines?: readonly PlotReferenceLine[];
  xDomain?: [number, number];
  yDomain?: [number, number];
  xScale?: 'linear' | 'log';
  height?: number;
}

function computeNiceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const rawStep = (max - min) / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1.5 ? 1 : norm <= 3 ? 2 : norm <= 7 ? 5 : 10;
  const step = niceNorm * mag;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) {
    ticks.push(Number(v.toPrecision(6)));
  }
  return ticks;
}

function computeLogTicks(min: number, max: number): number[] {
  const ticks: number[] = [];
  const startPow = Math.floor(Math.log10(Math.max(1e-6, min)));
  const endPow = Math.ceil(Math.log10(Math.max(1e-5, max)));
  for (let p = startPow; p <= endPow; p += 1) {
    const val = Math.pow(10, p);
    if (val >= min * 0.999 && val <= max * 1.001) {
      ticks.push(val);
    }
  }
  return ticks;
}

function formatTick(val: number): string {
  if (Math.abs(val) >= 1000 || (Math.abs(val) > 0 && Math.abs(val) < 0.01)) {
    return val.toExponential(1);
  }
  return Number(val.toPrecision(4)).toString();
}

export function Plot2D({
  title,
  xLabel,
  yLabel,
  series,
  markers = [],
  referenceLines = [],
  xDomain,
  yDomain,
  xScale = 'linear',
  height = 250,
}: Plot2DProps) {
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);

  const bounds = useMemo(() => {
    const allPts = series
      .flatMap((s) => s.points)
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    let xMin = xDomain?.[0] ?? (allPts.length ? Math.min(...allPts.map((p) => p.x)) : 0);
    let xMax = xDomain?.[1] ?? (allPts.length ? Math.max(...allPts.map((p) => p.x)) : 1);
    let yMin = yDomain?.[0] ?? (allPts.length ? Math.min(...allPts.map((p) => p.y)) : 0);
    let yMax = yDomain?.[1] ?? (allPts.length ? Math.max(...allPts.map((p) => p.y)) : 1);

    if (xMax <= xMin) xMax = xMin + 1;
    if (yMax <= yMin) {
      yMin -= 0.5;
      yMax += 0.5;
    } else if (!yDomain) {
      const pad = (yMax - yMin) * 0.08;
      yMin -= pad;
      yMax += pad;
    }

    if (xScale === 'log') {
      xMin = Math.max(1e-6, xMin);
      xMax = Math.max(xMin * 10, xMax);
    }

    return { xMin, xMax, yMin, yMax };
  }, [series, xDomain, xScale, yDomain]);

  const pad = { left: 54, right: 18, top: 18, bottom: 38 };

  const mapToPixel = useCallback(
    (x: number, y: number, width: number, canvasHeight: number) => {
      const plotW = Math.max(10, width - pad.left - pad.right);
      const plotH = Math.max(10, canvasHeight - pad.top - pad.bottom);

      const tx =
        xScale === 'log'
          ? (Math.log10(Math.max(1e-9, x)) - Math.log10(bounds.xMin)) /
            (Math.log10(bounds.xMax) - Math.log10(bounds.xMin))
          : (x - bounds.xMin) / (bounds.xMax - bounds.xMin);

      const ty = (y - bounds.yMin) / (bounds.yMax - bounds.yMin);

      return {
        px: pad.left + tx * plotW,
        py: pad.top + (1 - ty) * plotH,
      };
    },
    [bounds, pad.bottom, pad.left, pad.right, pad.top, xScale],
  );

  const handlePointerMove = useCallback(
    (pos: CanvasPointerPos) => {
      const plotW = Math.max(10, pos.width - pad.left - pad.right);
      const plotH = Math.max(10, pos.height - pad.top - pad.bottom);
      const tx = (pos.x - pad.left) / plotW;
      const ty = 1 - (pos.y - pad.top) / plotH;

      if (tx < 0 || tx > 1 || ty < 0 || ty > 1) {
        setHoverCoord(null);
        return;
      }

      const xVal =
        xScale === 'log'
          ? Math.pow(
              10,
              Math.log10(bounds.xMin) + tx * (Math.log10(bounds.xMax) - Math.log10(bounds.xMin)),
            )
          : bounds.xMin + tx * (bounds.xMax - bounds.xMin);
      const yVal = bounds.yMin + ty * (bounds.yMax - bounds.yMin);
      setHoverCoord({ x: xVal, y: yVal });
    },
    [bounds, pad.bottom, pad.left, pad.right, pad.top, xScale],
  );

  const draw = useCallback(
    ({ ctx, width, height: h, palette }: CanvasDrawContext) => {
      const plotW = Math.max(10, width - pad.left - pad.right);
      const plotH = Math.max(10, h - pad.top - pad.bottom);

      // Background
      ctx.fillStyle = palette.bgCanvas;
      ctx.fillRect(0, 0, width, h);

      const xTicks =
        xScale === 'log'
          ? computeLogTicks(bounds.xMin, bounds.xMax)
          : computeNiceTicks(bounds.xMin, bounds.xMax, 6);
      const yTicks = computeNiceTicks(bounds.yMin, bounds.yMax, 5);

      ctx.lineWidth = 1;
      ctx.font = '11px "JetBrains Mono", monospace';

      // Gridlines & tick labels
      for (const xt of xTicks) {
        const { px } = mapToPixel(xt, bounds.yMin, width, h);
        ctx.strokeStyle = palette.borderSubtle;
        ctx.beginPath();
        ctx.moveTo(px, pad.top);
        ctx.lineTo(px, pad.top + plotH);
        ctx.stroke();

        ctx.fillStyle = palette.textMuted;
        ctx.textAlign = 'center';
        ctx.fillText(formatTick(xt), px, pad.top + plotH + 14);
      }

      for (const yt of yTicks) {
        const { py } = mapToPixel(bounds.xMin, yt, width, h);
        ctx.strokeStyle = palette.borderSubtle;
        ctx.beginPath();
        ctx.moveTo(pad.left, py);
        ctx.lineTo(pad.left + plotW, py);
        ctx.stroke();

        ctx.fillStyle = palette.textMuted;
        ctx.textAlign = 'right';
        ctx.fillText(formatTick(yt), pad.left - 6, py + 4);
      }

      // Plot border
      ctx.strokeStyle = palette.borderStrong;
      ctx.strokeRect(pad.left, pad.top, plotW, plotH);

      // Clip inside plot area
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.left, pad.top, plotW, plotH);
      ctx.clip();

      // Reference lines
      for (const ref of referenceLines) {
        const color = resolveColorToken(ref.color, palette.textMuted);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        if (ref.axis === 'x') {
          const { px } = mapToPixel(ref.value, bounds.yMin, width, h);
          ctx.moveTo(px, pad.top);
          ctx.lineTo(px, pad.top + plotH);
          ctx.stroke();
          if (ref.label) {
            ctx.fillStyle = color;
            ctx.textAlign = 'left';
            ctx.fillText(ref.label, px + 4, pad.top + 13);
          }
        } else {
          const { py } = mapToPixel(bounds.xMin, ref.value, width, h);
          ctx.moveTo(pad.left, py);
          ctx.lineTo(pad.left + plotW, py);
          ctx.stroke();
          if (ref.label) {
            ctx.fillStyle = color;
            ctx.textAlign = 'right';
            ctx.fillText(ref.label, pad.left + plotW - 6, py - 4);
          }
        }
        ctx.setLineDash([]);
      }

      // Data series
      series.forEach((s, idx) => {
        const defaultColors = [palette.signal, palette.shock, palette.expansion, palette.theory];
        const color = resolveColorToken(s.color, defaultColors[idx % defaultColors.length]);
        ctx.strokeStyle = color;
        ctx.lineWidth = s.lineWidth ?? 2.2;
        ctx.setLineDash(s.dashed ? [6, 4] : []);

        ctx.beginPath();
        let started = false;
        for (const pt of s.points) {
          if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
            started = false;
            continue;
          }
          if (xScale === 'log' && pt.x <= 0) continue;
          const { px, py } = mapToPixel(pt.x, pt.y, width, h);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // Live operating markers
      for (const m of markers) {
        if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) continue;
        const { px, py } = mapToPixel(m.x, m.y, width, h);
        const color = resolveColorToken(m.color, palette.shock);
        const r = m.radius ?? 5;

        ctx.fillStyle = palette.bgCanvas;
        ctx.beginPath();
        ctx.arc(px, py, r + 2, 0, 2 * Math.PI);
        ctx.fill();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, 2 * Math.PI);
        ctx.fill();

        if (m.label) {
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textAlign = px > width * 0.72 ? 'right' : 'left';
          const offsetX = px > width * 0.72 ? -8 : 8;
          ctx.fillText(m.label, px + offsetX, py - 6);
        }
      }

      ctx.restore();

      // Axis labels
      ctx.fillStyle = palette.textSecondary;
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(xLabel, pad.left + plotW / 2, h - 6);

      ctx.save();
      ctx.translate(14, pad.top + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText(yLabel, 0, 0);
      ctx.restore();
    },
    [
      bounds,
      mapToPixel,
      markers,
      pad.bottom,
      pad.left,
      pad.right,
      pad.top,
      referenceLines,
      series,
      xLabel,
      xScale,
      yLabel,
    ],
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          {title && <h3 className="text-sm font-semibold">{title}</h3>}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {series.map((s, idx) => {
              const fallbackColors = [
                'var(--phys-signal)',
                'var(--phys-shock)',
                'var(--phys-expansion)',
                'var(--phys-theory)',
              ];
              const color = s.color ?? fallbackColors[idx % fallbackColors.length];
              return (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span
                    className="inline-block h-0.5 w-4"
                    style={{
                      backgroundColor: s.dashed ? 'transparent' : color,
                      borderTop: s.dashed ? `2px dashed ${color}` : undefined,
                    }}
                  />
                  <span>{s.label}</span>
                </span>
              );
            })}
          </div>
        </div>

        {hoverCoord && (
          <span
            className="font-mono text-[11px] tabular-nums"
            style={{ color: 'var(--text-muted)' }}
          >
            x={formatTick(hoverCoord.x)}, y={formatTick(hoverCoord.y)}
          </span>
        )}
      </div>

      <InteractiveCanvas
        height={height}
        ariaLabel={title ? `${title} plot` : `${yLabel} versus ${xLabel} plot`}
        draw={draw}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverCoord(null)}
      />
    </div>
  );
}
