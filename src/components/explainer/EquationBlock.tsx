import { KaTeXInline } from '@/components/ui/KaTeXInline';
import type { EquationEntry } from './types';

export function EquationBlock({ equations }: { equations: readonly EquationEntry[] }) {
  return (
    <div className="space-y-3">
      {equations.map((eq) => (
        <div
          key={eq.title}
          className="rounded-xl border p-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          <div
            className="text-xs font-mono uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            {eq.title}
          </div>

          <div className="mt-2 overflow-x-auto py-1">
            <KaTeXInline math={eq.symbolicLatex} displayMode />
          </div>

          {eq.liveLatex && (
            <div
              className="mt-2 overflow-x-auto rounded-lg border px-3 py-2 text-sm"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div
                className="mb-1 text-[10px] font-mono uppercase tracking-wider"
                style={{ color: 'var(--phys-signal)' }}
              >
                Live Substituted Values
              </div>
              <KaTeXInline math={eq.liveLatex} displayMode />
            </div>
          )}

          {eq.note && (
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {eq.note}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
