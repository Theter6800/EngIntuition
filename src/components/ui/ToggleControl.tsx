import { useId } from 'react';

export interface ToggleControlProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
  badge?: string;
  tone?: 'signal' | 'shock';
}

export function ToggleControl({
  label,
  checked,
  onChange,
  description,
  badge,
  tone = 'signal',
}: ToggleControlProps) {
  const id = useId();
  const activeColor = tone === 'shock' ? 'var(--phys-shock)' : 'var(--phys-signal)';

  return (
    <div
      className="rounded-lg border p-3"
      style={{
        borderColor: checked ? activeColor : 'var(--border-subtle)',
        backgroundColor: 'var(--bg-canvas)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor={id} className="cursor-pointer text-sm font-medium">
              {label}
            </label>
            {badge && (
              <span
                className="rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide"
                style={{
                  backgroundColor: `color-mix(in srgb, ${activeColor} 15%, transparent)`,
                  color: activeColor,
                }}
              >
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
              {description}
            </p>
          )}
        </div>

        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onChange(!checked)}
          className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors"
          style={{
            backgroundColor: checked ? activeColor : 'var(--border-strong)',
          }}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
              checked ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
