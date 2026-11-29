import { GraduationCap, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { KaTeXInline } from '@/components/ui/KaTeXInline';
import { EXPLAINERS, SUBJECTS, getSubjectById } from '@/explainers/registry';
import type { SubjectId } from '@/explainers/types';

export function SubjectCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSubject = (searchParams.get('subject') as SubjectId | null) ?? 'all';
  const gateOnly = searchParams.get('track') === 'gate-me';
  const [query, setQuery] = useState('');

  const gateSubjects = useMemo(() => {
    const ids = new Set(EXPLAINERS.filter((e) => e.gateMe).map((e) => e.subjectId));
    return SUBJECTS.filter((s) => !gateOnly || ids.has(s.id));
  }, [gateOnly]);

  const filteredExplainers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXPLAINERS.filter((exp) => {
      if (gateOnly && !exp.gateMe) return false;
      if (activeSubject !== 'all' && exp.subjectId !== activeSubject) return false;
      if (!q) return true;
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.tagline.toLowerCase().includes(q) ||
        exp.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeSubject, gateOnly, query]);

  const setSubjectFilter = (subjectId: SubjectId | 'all') => {
    const next = new URLSearchParams(searchParams);
    if (subjectId === 'all') {
      next.delete('subject');
    } else {
      next.set('subject', subjectId);
    }
    setSearchParams(next);
  };

  const toggleGateTrack = () => {
    const next = new URLSearchParams(searchParams);
    if (gateOnly) {
      next.delete('track');
    } else {
      next.set('track', 'gate-me');
      next.delete('subject');
    }
    setSearchParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div
        className="flex flex-col justify-between gap-4 border-b pb-6 md:flex-row md:items-end"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Subjects &amp; Visualizers</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Browse {SUBJECTS.length} engineering disciplines and {EXPLAINERS.length} interactive
            visualizers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleGateTrack}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              gateOnly ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400' : ''
            }`}
            style={
              gateOnly
                ? undefined
                : { borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }
            }
          >
            <GraduationCap className="h-4 w-4" />
            <span>GATE ME Syllabus</span>
          </button>

          <label className="relative block w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shocks, PID, nozzle, orbit..."
              className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-sky-500"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            />
          </label>
        </div>
      </div>

      {/* Subject filter pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubjectFilter('all')}
          className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            activeSubject === 'all'
              ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400'
              : ''
          }`}
          style={
            activeSubject === 'all'
              ? undefined
              : { borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }
          }
        >
          All ({gateOnly ? EXPLAINERS.filter((e) => e.gateMe).length : EXPLAINERS.length})
        </button>

        {gateSubjects.map((subj) => {
          const isSelected = activeSubject === subj.id;
          return (
            <button
              key={subj.id}
              type="button"
              onClick={() => setSubjectFilter(subj.id)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                isSelected ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400' : ''
              }`}
              style={
                isSelected
                  ? undefined
                  : { borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }
              }
            >
              {subj.shortTitle}
            </button>
          );
        })}
      </div>

      {/* Explainer Grid */}
      {filteredExplainers.length === 0 ? (
        <div
          className="mt-8 rounded-xl border p-8 text-center"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <p className="font-medium">No explainers match this filter yet.</p>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Clear the search query or switch tracks to explore all engineering subjects.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredExplainers.map((exp) => {
            const subj = getSubjectById(exp.subjectId);
            return (
              <Link
                key={exp.slug}
                to={`/explainer/${exp.slug}`}
                className="flex flex-col justify-between rounded-xl border p-5 transition-colors hover:border-sky-500/60"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span style={{ color: subj?.accentColorVar }}>{subj?.shortTitle}</span>
                    <div className="flex items-center gap-1.5">
                      {exp.gateMe && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px]"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--phys-critical)',
                          }}
                        >
                          GATE ME
                        </span>
                      )}
                      <span
                        className="rounded px-2 py-0.5"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color:
                            exp.status === 'live' ? 'var(--phys-expansion)' : 'var(--text-muted)',
                        }}
                      >
                        {exp.status === 'live'
                          ? 'Live'
                          : `MVP #${exp.mvpNumber} • Phase ${exp.plannedPhase}`}
                      </span>
                    </div>
                  </div>

                  <h2 className="mt-2.5 text-lg font-semibold">{exp.title}</h2>
                  <p
                    className="mt-1.5 text-sm leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {exp.tagline}
                  </p>
                </div>

                {exp.keyEquations[0] && (
                  <div
                    className="mt-4 overflow-x-auto rounded-lg border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-canvas)',
                    }}
                  >
                    <KaTeXInline math={exp.keyEquations[0]} />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
