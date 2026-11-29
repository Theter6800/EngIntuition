import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveFourBar } from '@/physics/tom/linkagesGearsFlywheel';

interface FourBarParams extends Record<string, number | boolean | string> {
  l1Ground: number;
  l2Input: number;
  l3Coupler: number;
  l4Output: number;
  theta2Deg: number;
}

const SCHEMA: ParamSchema<FourBarParams> = {
  l1Ground: { type: 'number', default: 1.0, min: 0.4, max: 1.8, step: 0.1 },
  l2Input: { type: 'number', default: 0.4, min: 0.2, max: 1.4, step: 0.1 },
  l3Coupler: { type: 'number', default: 0.9, min: 0.4, max: 1.6, step: 0.1 },
  l4Output: { type: 'number', default: 0.8, min: 0.4, max: 1.6, step: 0.1 },
  theta2Deg: { type: 'number', default: 50, min: 0, max: 350, step: 10 },
};

const PRESETS: ScenarioPreset<FourBarParams>[] = [
  {
    id: 'crank-rocker',
    label: 'Grashof Crank–Rocker',
    params: { l1Ground: 1.0, l2Input: 0.4, l3Coupler: 0.9, l4Output: 0.8, theta2Deg: 50 },
  },
  {
    id: 'double-crank',
    label: 'Double-Crank Drag Link (Shortest Fixed)',
    params: { l1Ground: 0.4, l2Input: 1.0, l3Coupler: 0.9, l4Output: 0.8, theta2Deg: 40 },
  },
  {
    id: 'non-grashof',
    label: 'Non-Grashof Triple-Rocker (Locks Near Dead Center)',
    params: { l1Ground: 1.4, l2Input: 0.9, l3Coupler: 0.5, l4Output: 0.6, theta2Deg: 30 },
  },
];

export function FourBarGrashofExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const fb = useMemo(
    () =>
      solveFourBar(
        params.l1Ground,
        params.l2Input,
        params.l3Coupler,
        params.l4Output,
        params.theta2Deg,
      ),
    [params.l1Ground, params.l2Input, params.l3Coupler, params.l4Output, params.theta2Deg],
  );

  const ox = 220;
  const oy = 148;
  const scale = 115;
  const mapPt = (p: { x: number; y: number }) => ({ x: ox + p.x * scale, y: oy - p.y * scale });
  const o2 = mapPt(fb.pts.o2);
  const a = mapPt(fb.pts.a);
  const b = mapPt(fb.pts.b);
  const o4 = mapPt(fb.pts.o4);

  const poorMu = fb.transmissionAngleDeg < 35 || fb.transmissionAngleDeg > 145;
  const regime = !fb.isAssembled
    ? {
        label: 'LINKAGE CANNOT ASSEMBLE AT THIS θ₂ (Non-Grashof Toggle Limit!)',
        tone: 'shock' as const,
      }
    : poorMu
      ? {
          label: `${fb.classification} • Tight Transmission μ = ${fb.transmissionAngleDeg.toFixed(1)}° (< 35° Binding Risk)`,
          tone: 'critical' as const,
        }
      : {
          label: `${fb.classification} (Grashof ${fb.isGrashof ? 'Met' : 'Violated'}, μ = ${fb.transmissionAngleDeg.toFixed(1)}°)`,
          tone: 'expansion' as const,
        };

  return (
    <ExplainerShell
      subjectId="theory-of-machines"
      subjectTitle="Theory of Machines"
      title="Planar Four-Bar Linkage, Grashof Law & Transmission Angle"
      tagline="Sweep input crank θ₂ to classify Crank-Rockers vs. Double-Cranks via s + l ≤ p + q and monitor live transmission angle μ."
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
            label="Input Crank Angle"
            symbol="θ₂"
            value={params.theta2Deg}
            min={0}
            max={350}
            step={10}
            unit="°"
            onChange={(v) => setParam('theta2Deg', v)}
          />
          <ParameterSlider
            label="Ground Link (Frame)"
            symbol="L₁"
            value={params.l1Ground}
            min={0.4}
            max={1.8}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('l1Ground', v)}
          />
          <ParameterSlider
            label="Input Link"
            symbol="L₂"
            value={params.l2Input}
            min={0.2}
            max={1.4}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('l2Input', v)}
          />
          <ParameterSlider
            label="Coupler Link"
            symbol="L₃"
            value={params.l3Coupler}
            min={0.4}
            max={1.6}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('l3Coupler', v)}
          />
          <ParameterSlider
            label="Output Link"
            symbol="L₄"
            value={params.l4Output}
            min={0.4}
            max={1.6}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('l4Output', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Planar 4-bar linkage mechanism with live joints O2, A, B, O4"
        >
          <line
            x1={o2.x}
            y1={o2.y}
            x2={o4.x}
            y2={o4.y}
            stroke="var(--border-strong)"
            strokeWidth="4"
            strokeDasharray="6 4"
          />
          <line
            x1={o2.x}
            y1={o2.y}
            x2={a.x}
            y2={a.y}
            stroke="var(--phys-signal)"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <line
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="var(--phys-critical)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1={o4.x}
            y1={o4.y}
            x2={b.x}
            y2={b.y}
            stroke="var(--phys-expansion)"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          {[o2, a, b, o4].map((p, idx) => (
            <circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r="5.5"
              fill="var(--bg-surface)"
              stroke="var(--text-primary)"
              strokeWidth="2"
            />
          ))}
          <text
            x="16"
            y="24"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            {fb.classification} • Transmission Angle μ = {fb.transmissionAngleDeg.toFixed(1)}°
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Transmission Angle μ(θ₂) — Keep 45° ≤ μ ≤ 135° for Smooth Force Transfer"
          xLabel="Input Crank Angle θ₂ [deg]"
          yLabel="Transmission Angle μ [deg]"
          series={[
            {
              id: 'mu',
              label: 'Transmission Angle μ',
              points: fb.muCurve.map((p) => ({ x: p.theta2Deg, y: p.muDeg })),
              color: 'var(--phys-expansion)',
            },
          ]}
          markers={[
            {
              x: params.theta2Deg,
              y: fb.transmissionAngleDeg,
              label: `μ=${fb.transmissionAngleDeg.toFixed(0)}°`,
              color: 'var(--phys-shock)',
            },
          ]}
          referenceLines={[
            { axis: 'y', value: 90, label: 'Ideal μ=90°', color: 'var(--phys-theory)' },
          ]}
          xDomain={[0, 360]}
        />
      }
      telemetry={[
        {
          label: 'Grashof Sum',
          symbol: 's + l',
          value: (
            Math.min(params.l1Ground, params.l2Input, params.l3Coupler, params.l4Output) +
            Math.max(params.l1Ground, params.l2Input, params.l3Coupler, params.l4Output)
          ).toFixed(1),
          unit: 'm',
          tone: fb.isGrashof ? 'expansion' : 'shock',
        },
        {
          label: 'Transmission μ',
          symbol: 'μ',
          value: fb.transmissionAngleDeg.toFixed(1),
          unit: 'deg',
          tone: poorMu ? 'critical' : 'signal',
        },
        {
          label: 'Output θ₄',
          symbol: 'θ₄',
          value: fb.theta4Deg.toFixed(1),
          unit: 'deg',
          tone: 'theory',
        },
        {
          label: 'Class',
          symbol: 'Type',
          value: fb.classification.split(' ')[0],
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            <strong>Grashof’s Law (s + l ≤ p + q)</strong> decides whether at least one link can
            spin a full 360°! Fixing the <em>shortest</em> link turns both adjacent links into full
            cranks (<strong>Double-Crank</strong>); fixing a link <em>adjacent</em> to the shortest
            gives a <strong>Crank–Rocker</strong> (windshield wipers &amp; pumps).
          </p>
          <p>
            Even if a mechanism moves, force quality depends on the{' '}
            <strong>transmission angle μ</strong> between coupler and follower. When μ approaches 0°
            or 180°, the coupler tries to stretch rather than torque the rocker—jamming at
            dead-center!
          </p>
        </>
      }
      equations={[
        {
          title: 'Grashof Condition & Law-of-Cosines Transmission Angle',
          symbolicLatex:
            's + l \\le p + q, \\qquad \\cos\\mu = \\frac{L_3^2 + L_4^2 - (L_1^2 + L_2^2 - 2L_1L_2\\cos\\theta_2)}{2L_3L_4}',
          liveLatex: `\\mu = ${fb.transmissionAngleDeg.toFixed(1)}^\\circ`,
        },
      ]}
      derivations={[
        {
          title: 'Extremal Transmission Angles at θ₂ = 0° and 180°',
          explanation:
            'Because diagonal length d hits its minimum |L₁ − L₂| and maximum L₁ + L₂ when input L₂ aligns with ground L₁, μ_min and μ_max occur at θ₂ = 0° and 180°.',
          latex: '\\theta_2 = 0^\\circ, 180^\\circ \\implies \\mu_{\\text{extremes}}',
        },
      ]}
      assumptions={[
        {
          title: 'Rigid Planar Revolute Links, Zero Pin Clearance',
          detail: 'Uses rigid vector loop closure neglecting inertia and bearing play.',
          breaksWhen:
            'Near μ ≈ 0° or 180° without flywheel inertia, backlash causes linkage lock-up.',
        },
      ]}
      applications={[
        {
          title: 'Windshield Wipers, Locking Pliers & Aircraft Landing Gear',
          domain: 'Kinematics of Machinery',
          description:
            'Landing gear linkages intentionally approach dead-center toggle (μ → 180°) to lock wheels mechanically against huge runway loads.',
        },
      ]}
      questions={[
        {
          id: 'fb-q1',
          prompt:
            'In a Grashof four-bar chain (s + l < p + q), which link must be fixed to produce a Double-Crank (drag-link) mechanism?',
          options: [
            'The longest link',
            'The shortest link',
            'Link opposite to the shortest link',
            'Any intermediate link',
          ],
          correctIndex: 1,
          explanation:
            'Inverting the chain by fixing the shortest link s yields a Double-Crank where both input and output rotate 360°.',
          scenarioLabel: 'Load Double-Crank',
          scenarioParams: {
            l1Ground: 0.4,
            l2Input: 1.0,
            l3Coupler: 0.9,
            l4Output: 0.8,
            theta2Deg: 40,
          },
        },
      ]}
      references={[
        {
          citation: 'S. S. Rattan, Theory of Machines (GATE Standard Reference)',
          detail: 'Chapter 1: Planar Mechanisms, Inversions & Grashof Criterion.',
        },
      ]}
      validationSummary="Verified Grashof classifications and exact vector-loop transmission angles in Vitest."
    />
  );
}
