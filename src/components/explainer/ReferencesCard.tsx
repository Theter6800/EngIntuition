import { BookMarked, ShieldCheck } from 'lucide-react';
import type { ReferenceItem } from './types';

export interface ReferencesCardProps {
  references: readonly ReferenceItem[];
  validationSummary?: string;
}

export function ReferencesCard({ references, validationSummary }: ReferencesCardProps) {
  return (
    <div className="space-y-4">
      {validationSummary && (
        <div
          className="flex items-start gap-3 rounded-xl border p-4"
          style={{
            borderColor: 'color-mix(in srgb, var(--phys-expansion) 35%, transparent)',
            backgroundColor: 'color-mix(in srgb, var(--phys-expansion) 8%, transparent)',
          }}
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0"
            style={{ color: 'var(--phys-expansion)' }}
          />
          <div>
            <div className="text-sm font-semibold">Mathematical Validation</div>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {validationSummary}
            </p>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {references.map((ref) => (
          <div
            key={ref.citation}
            className="flex items-start gap-3 rounded-xl border p-4"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <BookMarked
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: 'var(--phys-signal)' }}
            />
            <div>
              <div className="text-sm font-semibold">{ref.citation}</div>
              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {ref.detail}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
