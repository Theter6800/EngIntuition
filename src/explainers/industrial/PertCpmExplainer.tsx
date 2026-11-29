import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solvePertCpm } from '@/physics/industrial/operationsResearch';

interface PertParams extends Record<string, number | boolean | string> {
  durB: number;
  durC: number;
  durE: number;
  pessimisticCMargin: number;
  targetTime: number;
}

const SCHEMA: ParamSchema<PertParams> = {
  durB: { type: 'number', default: 4, min: 2, max: 9, step: 1 },
  durC: { type: 'number', default: 6, min: 2, max: 10, step: 1 },
  durE: { type: 'number', default: 5, min: 2, max: 9, step: 1 },
  pessimisticCMargin: { type: 'number', default: 3, min: 1, max: 8, step: 1 },
  targetTime: { type: 'number', default: 18, min: 12, max: 26, step: 0.5 },
};

const PRESETS: ScenarioPreset<PertParams>[] = [
  {
    id: 'c-critical-route',
    label: 'Activity C Governs Critical Path (A–C–E–F)',
    params: { durB: 4, durC: 6, durE: 5, pessimisticCMargin: 3, targetTime: 18.5 },
  },
  {
    id: 'crash-c-shift-b',
    label: 'Crash C → Path Shifts to A–B–E–F!',
    params: { durB: 7, durC: 3, durE: 5, pessimisticCMargin: 1, targetTime: 19 },
  },
];

export function PertCpmExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const pert = useMemo(
    () =>
      solvePertCpm(
        params.durB,
        params.durC,
        params.durE,
        params.pessimisticCMargin,
        params.targetTime,
      ),
    [params.durB, params.durC, params.durE, params.pessimisticCMargin, params.targetTime],
  );

  const regime = {
    label: `Critical Path: ${pert.criticalPathIds.join(' → ')} (T_proj = ${pert.projectDuration.toFixed(2)} wk, P(≤${params.targetTime}) = ${pert.probOnTimePct.toFixed(1)}%)`,
    tone:
      pert.probOnTimePct >= 80
        ? ('expansion' as const)
        : pert.probOnTimePct >= 50
          ? ('signal' as const)
          : ('shock' as const),
  };

  // Fixed AON node layout on 600x235
  const pos: Record<string, { x: number; y: number }> = {
    A: { x: 75, y: 115 },
    B: { x: 205, y: 60 },
    C: { x: 205, y: 170 },
    D: { x: 350, y: 60 },
    E: { x: 350, y: 170 },
    F: { x: 495, y: 115 },
  };

  const actById = new Map(pert.activities.map((a) => [a.id, a]));

  return (
    <ExplainerShell
      subjectId="industrial-engineering"
      subjectTitle="Industrial Engineering & OR"
      title="PERT / CPM Project Network, Total Float & Completion Probability"
      tagline="Run Forward & Backward passes to expose zero-slack Critical Path chains—and compute P(T ≤ Target) via critical-path PERT variance Σσ²."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Task B Duration (tm)"
            symbol="t_B"
            value={params.durB}
            min={2}
            max={9}
            step={1}
            unit="wk"
            onChange={(v) => setParam('durB', v)}
          />
          <ParameterSlider
            label="Task C Most Likely (tm)"
            symbol="t_C"
            value={params.durC}
            min={2}
            max={10}
            step={1}
            unit="wk"
            onChange={(v) => setParam('durC', v)}
          />
          <ParameterSlider
            label="Task C Pessimistic Spread"
            symbol="t_p−t_m"
            value={params.pessimisticCMargin}
            min={1}
            max={8}
            step={1}
            unit="wk"
            onChange={(v) => setParam('pessimisticCMargin', v)}
          />
          <ParameterSlider
            label="Task E Duration (tm)"
            symbol="t_E"
            value={params.durE}
            min={2}
            max={9}
            step={1}
            unit="wk"
            onChange={(v) => setParam('durE', v)}
          />
          <ParameterSlider
            label="Target Deadline"
            symbol="T_target"
            value={params.targetTime}
            min={12}
            max={26}
            step={0.5}
            unit="wk"
            precision={1}
            onChange={(v) => setParam('targetTime', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Activity-on-Node PERT/CPM directed acyclic graph showing critical path"
        >
          {/* Edges */}
          {pert.activities.flatMap((act) =>
            act.pred.map((pid) => {
              const p1 = pos[pid];
              const p2 = pos[act.id];
              const bothCrit = act.isCritical && actById.get(pid)?.isCritical;
              return (
                <line
                  key={`${pid}-${act.id}`}
                  x1={p1.x + 28}
                  y1={p1.y}
                  x2={p2.x - 32}
                  y2={p2.y}
                  stroke={bothCrit ? 'var(--phys-shock)' : 'var(--border-strong)'}
                  strokeWidth={bothCrit ? '2.8' : '1.5'}
                  markerEnd={bothCrit ? 'url(#arrow-shock)' : 'url(#arrow-signal)'}
                />
              );
            }),
          )}

          {/* Nodes */}
          {pert.activities.map((a) => {
            const p = pos[a.id];
            return (
              <g key={a.id}>
                <rect
                  x={p.x - 28}
                  y={p.y - 24}
                  width="56"
                  height="48"
                  rx="8"
                  fill="var(--bg-surface)"
                  stroke={a.isCritical ? 'var(--phys-shock)' : 'var(--phys-signal)'}
                  strokeWidth={a.isCritical ? '2.5' : '1.6'}
                />
                <text
                  x={p.x}
                  y={p.y - 4}
                  textAnchor="middle"
                  fill={a.isCritical ? 'var(--phys-shock)' : 'var(--text-primary)'}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {a.id} ({a.te.toFixed(1)})
                </text>
                <text
                  x={p.x}
                  y={p.y + 13}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  TF={a.totalFloat.toFixed(1)}
                </text>
              </g>
            );
          })}

          <text
            x="16"
            y="218"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Expected T = {pert.projectDuration.toFixed(2)} wk • Critical σ ={' '}
            {pert.projectStdDev.toFixed(2)} wk • P(T ≤ {params.targetTime}) ={' '}
            {pert.probOnTimePct.toFixed(1)}%
          </text>
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        {
          label: 'Critical Path',
          symbol: 'CP',
          value: pert.criticalPathIds.join('-'),
          tone: 'shock',
        },
        {
          label: 'Project Duration',
          symbol: 'T_E',
          value: pert.projectDuration.toFixed(2),
          unit: 'wk',
          tone: 'signal',
        },
        {
          label: 'Project Std Dev',
          symbol: 'σ_p',
          value: pert.projectStdDev.toFixed(2),
          unit: 'wk',
          tone: 'theory',
        },
        {
          label: 'On-Time Prob.',
          symbol: 'P(≤T)',
          value: `${pert.probOnTimePct.toFixed(1)}%`,
          tone: pert.probOnTimePct >= 75 ? 'expansion' : 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            The <strong>Forward Pass</strong> propagates max finish time forward (ES, EF), while the{' '}
            <strong>Backward Pass</strong> propagates min start deadlines backward (LS, LF). Every
            activity with zero wiggle room (<strong>Total Float = LS − ES = 0</strong>) forms the
            bottleneck <strong>Critical Path</strong>!
          </p>
          <p>
            In PERT, only activities <em>along the Critical Path</em> add variance (σ_p² = Σ σ_i²)
            to overall deadline risk—never blindly sum non-critical variances!
          </p>
        </>
      }
      equations={[
        {
          title: 'PERT Expected Time, Variance & Normal Z-Score',
          symbolicLatex:
            't_e = \\frac{t_o + 4t_m + t_p}{6}, \\qquad \\sigma = \\frac{t_p - t_o}{6}, \\qquad Z = \\frac{T_{\\text{target}} - T_E}{\\sqrt{\\sum_{\\text{crit}}\\sigma_i^2}}',
          liveLatex: `T_E = ${pert.projectDuration.toFixed(2)}\\text{ wk}, \\quad \\sigma_p = ${pert.projectStdDev.toFixed(2)}\\text{ wk}`,
        },
      ]}
      derivations={[
        {
          title: 'Total Float vs. Free Float',
          explanation:
            'Total Float = LS − ES measures delay before hurting the final project deadline; crashing non-critical tasks wastes money without shortening T_E.',
          latex: '\\text{TF} = \\text{LS} - \\text{ES} = \\text{LF} - \\text{EF}',
        },
      ]}
      assumptions={[
        {
          title: 'Beta Activity Distributions & Single Dominant Critical Path',
          detail: 'Applies Central Limit Theorem summing variances along critical activities.',
          breaksWhen:
            'Parallel near-critical paths can cause merge-event bias making actual finish slightly later than T_E.',
        },
      ]}
      applications={[
        {
          title: 'Plant Turnarounds, Construction & Launch Scheduling',
          domain: 'Project Management',
          description:
            'Identifies exact tasks to crash (steepest $/day saved) while ignoring positive-float non-critical activities.',
        },
      ]}
      questions={[
        {
          id: 'pt-q1',
          prompt:
            'GATE NAT: A PERT activity has optimistic time t_o = 4 days, most likely t_m = 6 days, and pessimistic t_p = 14 days. Compute its expected time t_e (in days).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 7.0, toleranceAbs: 0.05, unit: 'days' },
          explanation: 't_e = (4 + 4×6 + 14) / 6 = (4 + 24 + 14) / 6 = 42 / 6 = 7.0 days.',
          scenarioLabel: 'Load Critical C Route',
          scenarioParams: { durB: 4, durC: 6, durE: 5, pessimisticCMargin: 3, targetTime: 18.5 },
        },
      ]}
      references={[
        {
          citation: 'Hamdy A. Taha; Frederick S. Hillier, Introduction to Operations Research',
          detail: 'Chapter 10: Project Scheduling with PERT–CPM.',
        },
      ]}
      validationSummary="Verified forward/backward float zeroing on critical path and normal Z-probability calculation in Vitest."
    />
  );
}
