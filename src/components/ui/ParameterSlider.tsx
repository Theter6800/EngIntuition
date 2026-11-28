import { useEffect, useId, useState } from 'react';
import { clampNumber } from '@/hooks/explainerParams';

export interface ParameterSliderProps {
  label: string;
  symbol?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  precision?: number;
  description?: string;
  onChange: (value: number) => void;
}

export function ParameterSlider({
  label,
  symbol,
  value,
  min,
  max,
  step = 0.01,
  unit,
  precision = 2,
  description,
  onChange,
}: ParameterSliderProps) {
  const id = useId();
  const [draft, setDraft] = useState(value.toFixed(precision));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setDraft(value.toFixed(precision));
    }
  }, [value, precision, editing]);

  const commitDraft = () => {
    setEditing(false);
    const parsed = Number(draft);
    if (Number.isFinite(parsed)) {
      onChange(clampNumber(parsed, min, max));
    } else {
      setDraft(value.toFixed(precision));
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          <span>{label}</span>
          {symbol && (
            <span className="ml-1.5 font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
              ({symbol})
            </span>
          )}
        </label>

        <div className="flex items-center gap-1">
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            aria-label={`${label} numeric value`}
            onFocus={() => setEditing(true)}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDraft();
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setEditing(false);
                setDraft(value.toFixed(precision));
                e.currentTarget.blur();
              }
            }}
            className="w-20 rounded-md border px-2 py-0.5 text-right font-mono text-xs tabular-nums outline-none focus:ring-2 focus:ring-sky-500"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
            }}
          />
          {unit && (
            <span className="min-w-[2rem] font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
              {unit}
            </span>
          )}
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${value.toFixed(precision)}${unit ? ` ${unit}` : ''}`}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-lg accent-sky-500"
        style={{ backgroundColor: 'var(--bg-elevated)' }}
      />

      <div
        className="flex justify-between font-mono text-[11px] tabular-nums"
        style={{ color: 'var(--text-muted)' }}
      >
        <span>
          {min}
          {unit ? ` ${unit}` : ''}
        </span>
        <span>
          {max}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>

      {description && (
        <p className="text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
          {description}
        </p>
      )}
    </div>
  );
}
