import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import type { TelemetryItem } from './types';

const TONE_COLOR: Record<PhysicsTone, string> = {
  signal: 'var(--phys-signal)',
  shock: 'var(--phys-shock)',
  critical: 'var(--phys-critical)',
  expansion: 'var(--phys-expansion)',
  theory: 'var(--phys-theory)',
  neutral: 'var(--text-primary)',
};

export function TelemetryGrid({ items }: { items: readonly TelemetryItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item) => {
        const valueColor = item.tone ? TONE_COLOR[item.tone] : 'var(--text-primary)';
        return (
          <div
            key={`${item.label}-${item.symbol ?? ''}`}
            className="rounded-lg border px-3 py-2.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="truncate font-medium" style={{ color: 'var(--text-secondary)' }}>
                {item.label}
              </span>
              {item.symbol && (
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                  {item.symbol}
                </span>
              )}
            </div>

            <div className="mt-1 flex items-baseline gap-1">
              <span
                className="font-mono text-lg font-semibold tracking-tight tabular-nums"
                style={{ color: valueColor }}
              >
                {item.value}
              </span>
              {item.unit && (
                <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                  {item.unit}
                </span>
              )}
            </div>

            {item.sublabel && (
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {item.sublabel}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
