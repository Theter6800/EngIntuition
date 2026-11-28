import { Check, Link2, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { ParamValue } from '@/hooks/explainerParams';
import type { ScenarioPreset } from './types';

export interface ScenarioBarProps<T extends Record<string, ParamValue>> {
  presets: readonly ScenarioPreset<T>[];
  activePresetId: string | null;
  isDefault: boolean;
  onSelectPreset: (id: string) => void;
  onReset: () => void;
}

export function ScenarioBar<T extends Record<string, ParamValue>>({
  presets,
  activePresetId,
  isDefault,
  onSelectPreset,
  onReset,
}: ScenarioBarProps<T>) {
  const [copied, setCopied] = useState(false);

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in non-HTTPS contexts
    }
  };

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className="mr-1 font-mono text-[11px] uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          Scenarios:
        </span>
        {presets.map((preset) => {
          const active = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.id)}
              title={preset.description}
              className="cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
              style={
                active
                  ? {
                      borderColor: 'var(--phys-signal)',
                      backgroundColor: 'color-mix(in srgb, var(--phys-signal) 14%, transparent)',
                      color: 'var(--phys-signal)',
                    }
                  : {
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-canvas)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onReset}
          disabled={isDefault}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--text-secondary)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={handleCopyShareUrl}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
          style={{
            borderColor: copied ? 'var(--phys-expansion)' : 'var(--border-strong)',
            backgroundColor: 'var(--bg-canvas)',
            color: copied ? 'var(--phys-expansion)' : 'var(--text-secondary)',
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
          <span>{copied ? 'Link Copied' : 'Share State'}</span>
        </button>
      </div>
    </div>
  );
}
