import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { ParamValue } from '@/hooks/explainerParams';
import type { PracticeQuestion } from './types';

export interface PracticeQuizProps<T extends Record<string, ParamValue>> {
  questions: readonly PracticeQuestion<T>[];
  onLoadScenario?: (params: Partial<T>) => void;
}

function isNatCorrect(val: number, q: PracticeQuestion<Record<string, ParamValue>>): boolean {
  if (!q.natAnswer || !Number.isFinite(val)) return false;
  const { target, tolerancePct = 2.0, toleranceAbs = 1e-4 } = q.natAnswer;
  const tol = Math.max(toleranceAbs, Math.abs(target) * (tolerancePct / 100));
  return Math.abs(val - target) <= tol;
}

export function PracticeQuiz<T extends Record<string, ParamValue>>({
  questions,
  onLoadScenario,
}: PracticeQuizProps<T>) {
  const [selectedByQ, setSelectedByQ] = useState<Record<string, number>>({});
  const [natDraftByQ, setNatDraftByQ] = useState<Record<string, string>>({});
  const [natSubmittedByQ, setNatSubmittedByQ] = useState<Record<string, number>>({});

  const answeredCount = questions.reduce((acc, q) => {
    if (q.natAnswer) return natSubmittedByQ[q.id] !== undefined ? acc + 1 : acc;
    return selectedByQ[q.id] !== undefined ? acc + 1 : acc;
  }, 0);

  const correctCount = questions.reduce((acc, q) => {
    if (q.natAnswer) {
      const sub = natSubmittedByQ[q.id];
      return sub !== undefined &&
        isNatCorrect(sub, q as PracticeQuestion<Record<string, ParamValue>>)
        ? acc + 1
        : acc;
    }
    return selectedByQ[q.id] === q.correctIndex ? acc + 1 : acc;
  }, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span style={{ color: 'var(--text-muted)' }}>
          CONCEPTUAL &amp; QUANTITATIVE CHECK ({questions.length} QUESTIONS)
        </span>
        <span style={{ color: 'var(--phys-signal)' }}>
          Score: {correctCount} / {answeredCount} answered
        </span>
      </div>

      <div className="space-y-4">
        {questions.map((q, qIdx) => {
          const isNat = Boolean(q.natAnswer);
          const picked = selectedByQ[q.id];
          const natVal = natSubmittedByQ[q.id];
          const isAnswered = isNat ? natVal !== undefined : picked !== undefined;
          const isCorrect = isNat
            ? natVal !== undefined &&
              isNatCorrect(natVal, q as PracticeQuestion<Record<string, ParamValue>>)
            : picked === q.correctIndex;

          return (
            <div
              key={q.id}
              className="rounded-xl border p-4"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium">
                  <span className="mr-2 font-mono text-xs" style={{ color: 'var(--phys-signal)' }}>
                    Q{qIdx + 1}.{isNat ? ' [NAT]' : ''}
                  </span>
                  {q.prompt}
                </p>

                {q.scenarioParams && onLoadScenario && (
                  <button
                    type="button"
                    onClick={() => onLoadScenario(q.scenarioParams!)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-sky-500/10"
                    style={{
                      borderColor: 'var(--phys-signal)',
                      color: 'var(--phys-signal)',
                    }}
                  >
                    <Play className="h-3 w-3" />
                    <span>{q.scenarioLabel ?? 'Load in Visualizer'}</span>
                  </button>
                )}
              </div>

              {isNat && q.natAnswer ? (
                <form
                  className="mt-3 flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = Number.parseFloat(natDraftByQ[q.id] ?? '');
                    if (Number.isFinite(parsed)) {
                      setNatSubmittedByQ((prev) => ({ ...prev, [q.id]: parsed }));
                    }
                  }}
                >
                  <input
                    type="number"
                    step="any"
                    value={natDraftByQ[q.id] ?? ''}
                    onChange={(e) =>
                      setNatDraftByQ((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Enter numerical value..."
                    className="w-48 rounded-lg border px-3 py-1.5 font-mono text-sm outline-none focus:ring-2 focus:ring-sky-500"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  {q.natAnswer.unit && (
                    <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                      {q.natAnswer.unit}
                    </span>
                  )}
                  <button
                    type="submit"
                    className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-sky-500/15"
                    style={{
                      borderColor: 'var(--phys-signal)',
                      color: 'var(--phys-signal)',
                    }}
                  >
                    Check NAT
                  </button>
                </form>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const chosen = picked === optIdx;
                    const rightOption = optIdx === q.correctIndex;

                    let borderColor = 'var(--border-subtle)';
                    let bgColor = 'var(--bg-surface)';
                    if (isAnswered) {
                      if (rightOption) {
                        borderColor = 'var(--phys-expansion)';
                        bgColor = 'color-mix(in srgb, var(--phys-expansion) 10%, transparent)';
                      } else if (chosen) {
                        borderColor = 'var(--phys-critical)';
                        bgColor = 'color-mix(in srgb, var(--phys-critical) 10%, transparent)';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedByQ((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className="cursor-pointer rounded-lg border px-3 py-2 text-left text-xs transition-colors sm:text-sm"
                        style={{ borderColor, backgroundColor: bgColor }}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {isAnswered && (
                <div
                  className="mt-3 flex items-start gap-2 rounded-lg border p-3 text-xs leading-relaxed sm:text-sm"
                  style={{
                    borderColor: isCorrect ? 'var(--phys-expansion)' : 'var(--phys-critical)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {isCorrect ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: 'var(--phys-expansion)' }}
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: 'var(--phys-critical)' }}
                    />
                  )}
                  <div>
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {isCorrect
                        ? 'Correct — '
                        : isNat && q.natAnswer
                          ? `Expected ≈ ${q.natAnswer.target}${q.natAnswer.unit ? ` ${q.natAnswer.unit}` : ''} — `
                          : 'Not quite — '}
                    </span>
                    {q.explanation}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
