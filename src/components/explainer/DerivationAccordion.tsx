import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { KaTeXInline } from '@/components/ui/KaTeXInline';
import type { DerivationStep } from './types';

export function DerivationAccordion({ steps }: { steps: readonly DerivationStep[] }) {
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const toggle = (idx: number) => {
    setOpenIndices((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  return (
    <div className="space-y-2.5">
      {steps.map((step, idx) => {
        const isOpen = openIndices.includes(idx);
        return (
          <div
            key={step.title}
            className="overflow-hidden rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <button
              type="button"
              onClick={() => toggle(idx)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-slate-500/5"
              aria-expanded={isOpen}
            >
              <span className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--phys-signal)',
                  }}
                >
                  {idx + 1}
                </span>
                <span>{step.title}</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                style={{ color: 'var(--text-muted)' }}
              />
            </button>

            {isOpen && (
              <div
                className="border-t px-4 py-3 text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <p className="leading-relaxed">{step.explanation}</p>
                {step.latex && (
                  <div
                    className="mt-3 overflow-x-auto rounded-lg border px-3 py-2"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <KaTeXInline math={step.latex} displayMode />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
