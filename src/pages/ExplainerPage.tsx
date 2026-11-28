import { ArrowLeft, Construction } from 'lucide-react';
import { Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { KaTeXInline } from '@/components/ui/KaTeXInline';
import { getExplainerBySlug, getSubjectById } from '@/explainers/registry';

export function ExplainerPage() {
  const { slug } = useParams<{ slug: string }>();
  const meta = slug ? getExplainerBySlug(slug) : undefined;

  if (!meta) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold">Explainer not found</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          The requested visualizer slug does not exist in the registry.
        </p>
        <Link
          to="/catalog"
          className="mt-6 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white"
          style={{ backgroundColor: 'var(--phys-signal)' }}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Catalog</span>
        </Link>
      </div>
    );
  }

  const subject = getSubjectById(meta.subjectId);
  const LiveComponent = meta.component;

  if (LiveComponent) {
    return (
      <Suspense
        fallback={
          <div
            className="mx-auto max-w-7xl px-4 py-12 font-mono text-sm"
            style={{ color: 'var(--text-muted)' }}
          >
            Loading visualizer kernel...
          </div>
        }
      >
        <LiveComponent />
      </Suspense>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link
        to="/catalog"
        className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
        style={{ color: 'var(--phys-signal)' }}
      >
        <ArrowLeft className="h-4 w-4" />
        <span>All Subjects &amp; Visualizers</span>
      </Link>

      <div
        className="mt-6 rounded-2xl border p-6 sm:p-8"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span style={{ color: subject?.accentColorVar }}>{subject?.title}</span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--phys-shock) 14%, transparent)',
              color: 'var(--phys-shock)',
            }}
          >
            <Construction className="h-3.5 w-3.5" />
            <span>Scheduled for Phase {meta.plannedPhase}</span>
          </span>
        </div>

        <h1 className="mt-3 text-3xl font-bold tracking-tight">{meta.title}</h1>
        <p className="mt-2 text-base" style={{ color: 'var(--text-secondary)' }}>
          {meta.tagline}
        </p>

        <div className="mt-6">
          <h2
            className="text-xs font-mono uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Governing Equations
          </h2>
          <div className="mt-2 space-y-2">
            {meta.keyEquations.map((eq, idx) => (
              <div
                key={idx}
                className="overflow-x-auto rounded-lg border px-4 py-3"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <KaTeXInline math={eq} displayMode />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {meta.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border px-2.5 py-1 text-xs font-mono"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
              }}
            >
              #{tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
