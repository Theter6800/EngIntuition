import { ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RegimeBadge, type PhysicsTone } from '@/components/ui/RegimeBadge';
import type { ParamValue } from '@/hooks/explainerParams';
import { ApplicationsCard } from './ApplicationsCard';
import { AssumptionsCard } from './AssumptionsCard';
import { DerivationAccordion } from './DerivationAccordion';
import { EquationBlock } from './EquationBlock';
import { PracticeQuiz } from './PracticeQuiz';
import { ReferencesCard } from './ReferencesCard';
import { ScenarioBar } from './ScenarioBar';
import { TelemetryGrid } from './TelemetryGrid';
import type {
  ApplicationItem,
  AssumptionItem,
  DerivationStep,
  EquationEntry,
  PracticeQuestion,
  ReferenceItem,
  ScenarioPreset,
  TelemetryItem,
} from './types';

type KnowledgeTabId =
  'intuition' | 'equations' | 'assumptions' | 'applications' | 'quiz' | 'references';

export interface ExplainerShellProps<T extends Record<string, ParamValue>> {
  subjectId: string;
  subjectTitle: string;
  title: string;
  tagline: string;
  regime: { label: string; tone: PhysicsTone; pulse?: boolean };

  presets: readonly ScenarioPreset<T>[];
  activePresetId: string | null;
  isDefault: boolean;
  onSelectPreset: (id: string) => void;
  onReset: () => void;
  onLoadScenario?: (params: Partial<T>) => void;

  controls: ReactNode;
  primaryViz: ReactNode;
  secondaryViz?: ReactNode;
  telemetry: readonly TelemetryItem[];

  intuition: ReactNode;
  equations: readonly EquationEntry[];
  derivations: readonly DerivationStep[];
  assumptions: readonly AssumptionItem[];
  applications: readonly ApplicationItem[];
  questions: readonly PracticeQuestion<T>[];
  references: readonly ReferenceItem[];
  validationSummary?: string;
}

export function ExplainerShell<T extends Record<string, ParamValue>>({
  subjectId,
  subjectTitle,
  title,
  tagline,
  regime,
  presets,
  activePresetId,
  isDefault,
  onSelectPreset,
  onReset,
  onLoadScenario,
  controls,
  primaryViz,
  secondaryViz,
  telemetry,
  intuition,
  equations,
  derivations,
  assumptions,
  applications,
  questions,
  references,
  validationSummary,
}: ExplainerShellProps<T>) {
  const [activeTab, setActiveTab] = useState<KnowledgeTabId>('intuition');

  const tabs: Array<{ id: KnowledgeTabId; label: string; count?: number }> = [
    { id: 'intuition', label: 'Physical Intuition' },
    { id: 'equations', label: 'Equations & Derivations' },
    { id: 'assumptions', label: 'Assumptions & Limits' },
    { id: 'applications', label: 'Applications' },
    { id: 'quiz', label: 'Practice Check', count: questions.length },
    { id: 'references', label: 'References & Validation' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Breadcrumb & Header */}
      <header className="space-y-2">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs font-mono"
          style={{ color: 'var(--text-muted)' }}
        >
          <Link to="/catalog" className="hover:underline">
            Catalog
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to={`/catalog?subject=${subjectId}`} className="hover:underline">
            {subjectTitle}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span style={{ color: 'var(--text-primary)' }}>{title}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {tagline}
            </p>
          </div>
          <RegimeBadge label={regime.label} tone={regime.tone} pulse={regime.pulse} />
        </div>
      </header>

      {/* Scenario & Share Bar */}
      <ScenarioBar
        presets={presets}
        activePresetId={activePresetId}
        isDefault={isDefault}
        onSelectPreset={onSelectPreset}
        onReset={onReset}
      />

      {/* Interactive Workspace */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Parameter Rail (below viz on mobile, left rail on desktop) */}
        <aside
          className="order-2 space-y-4 rounded-2xl border p-4 lg:order-1 lg:col-span-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div
            className="border-b pb-2 font-mono text-xs uppercase tracking-wider"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            Physical Parameters
          </div>
          <div className="space-y-4">{controls}</div>
        </aside>

        {/* Visualization & Telemetry Stage */}
        <section className="order-1 space-y-4 lg:order-2 lg:col-span-8">
          <div
            className="rounded-2xl border p-3 sm:p-4"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {primaryViz}
          </div>

          {secondaryViz && (
            <div
              className="rounded-2xl border p-3 sm:p-4"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              {secondaryViz}
            </div>
          )}

          <div
            className="rounded-2xl border p-3 sm:p-4"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div
              className="mb-2.5 font-mono text-[11px] uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Live Engineering Telemetry
            </div>
            <TelemetryGrid items={telemetry} />
          </div>
        </section>
      </div>

      {/* Deep-Dive Knowledge Tabs */}
      <section
        className="rounded-2xl border"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div
          className="flex gap-1 overflow-x-auto border-b px-3 pt-2"
          style={{ borderColor: 'var(--border-subtle)' }}
          role="tablist"
          aria-label="Explainer study sections"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className="shrink-0 cursor-pointer border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:text-sm"
                style={{
                  borderColor: active ? 'var(--phys-signal)' : 'transparent',
                  color: active ? 'var(--phys-signal)' : 'var(--text-secondary)',
                }}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className="ml-1.5 rounded-full px-1.5 py-0.5 font-mono text-[10px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-6">
          {activeTab === 'intuition' && (
            <div
              className="space-y-3 text-sm leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {intuition}
            </div>
          )}

          {activeTab === 'equations' && (
            <div className="space-y-6">
              <div>
                <h2 className="mb-3 text-base font-semibold">Governing Equations</h2>
                <EquationBlock equations={equations} />
              </div>
              <div>
                <h2 className="mb-3 text-base font-semibold">Step-by-Step Derivations</h2>
                <DerivationAccordion steps={derivations} />
              </div>
            </div>
          )}

          {activeTab === 'assumptions' && <AssumptionsCard items={assumptions} />}
          {activeTab === 'applications' && <ApplicationsCard items={applications} />}
          {activeTab === 'quiz' && (
            <PracticeQuiz questions={questions} onLoadScenario={onLoadScenario} />
          )}
          {activeTab === 'references' && (
            <ReferencesCard references={references} validationSummary={validationSummary} />
          )}
        </div>
      </section>
    </div>
  );
}
