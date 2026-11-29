import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  solveRollingAndImpact,
  type RollingBodyType,
} from '@/physics/mechanics/frictionAndDynamics';

interface RollParams extends Record<string, number | boolean | string> {
  bodyType: RollingBodyType;
  inclineDeg: number;
  muStatic: number;
  restitutionE: number;
}

const SCHEMA: ParamSchema<RollParams> = {
  bodyType: {
    type: 'string',
    default: 'cylinder',
    options: ['sphere', 'cylinder', 'ring', 'block'],
  },
  inclineDeg: { type: 'number', default: 25, min: 10, max: 50, step: 5 },
  muStatic: { type: 'number', default: 0.3, min: 0.05, max: 0.8, step: 0.05 },
  restitutionE: { type: 'number', default: 0.75, min: 0.0, max: 1.0, step: 0.05 },
};

const PRESETS: ScenarioPreset<RollParams>[] = [
  {
    id: 'pure-rolling-disk',
    label: 'Solid Cylinder Pure Rolling (a = 2/3 g sinθ)',
    params: { bodyType: 'cylinder', inclineDeg: 25, muStatic: 0.3, restitutionE: 0.8 },
  },
  {
    id: 'hoop-slipping',
    label: 'Steep Ramp Slipping Ring (μ < tanθ / 2)',
    params: { bodyType: 'ring', inclineDeg: 45, muStatic: 0.2, restitutionE: 0.5 },
  },
  {
    id: 'plastic-impact',
    label: 'Perfectly Plastic Impact (e = 0 → 50% KE Lost)',
    params: { bodyType: 'sphere', inclineDeg: 20, muStatic: 0.4, restitutionE: 0.0 },
  },
];

export function RollingImpactExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const dyn = useMemo(
    () =>
      solveRollingAndImpact(
        params.bodyType,
        params.inclineDeg,
        params.muStatic,
        params.restitutionE,
        4,
        4,
        6,
        0,
      ),
    [params.bodyType, params.inclineDeg, params.muStatic, params.restitutionE],
  );

  const regime = !dyn.rollsWithoutSlip
    ? {
        label: `SLIPPING DOWN RAMP! Need μ ≥ ${dyn.muMinRequired.toFixed(2)} for Pure Rolling (ICR Leaves Contact!)`,
        tone: 'shock' as const,
      }
    : {
        label: `Pure Rolling (v_top = 2v_cm, v_ICR = 0) • Impact e=${params.restitutionE.toFixed(2)} (${dyn.keLossPct.toFixed(0)}% ΔKE)`,
        tone: 'expansion' as const,
      };

  const thRad = (params.inclineDeg * Math.PI) / 180;
  const rx = 200;
  const ry = 135;

  return (
    <ExplainerShell
      subjectId="engineering-mechanics"
      subjectTitle="Engineering Mechanics"
      title="Rolling Without Slipping, ICR Velocity & Restitution Impact"
      tagline="See why rotational inertia slows hoops below spheres on an incline, how the contact point forms a zero-velocity ICR (v_top = 2v_cm), and how e controls collision energy loss."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Rolling Geometry (k = I / mR²)"
            value={params.bodyType}
            options={[
              { value: 'sphere', label: 'Solid Sphere (0.4)' },
              { value: 'cylinder', label: 'Cylinder (0.5)' },
              { value: 'ring', label: 'Hollow Ring (1.0)' },
              { value: 'block', label: 'Frictionless Block' },
            ]}
            onChange={(v) => setParam('bodyType', v)}
          />
          <ParameterSlider
            label="Ramp Angle"
            symbol="θ"
            value={params.inclineDeg}
            min={10}
            max={50}
            step={5}
            unit="°"
            onChange={(v) => setParam('inclineDeg', v)}
          />
          <ParameterSlider
            label="Static Friction"
            symbol="μ_s"
            value={params.muStatic}
            min={0.05}
            max={0.8}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('muStatic', v)}
          />
          <ParameterSlider
            label="Restitution Coeff."
            symbol="e"
            value={params.restitutionE}
            min={0}
            max={1}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('restitutionE', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 240"
          ariaLabel="Rolling wheel ICR velocity profile and 2-body impact diagram"
        >
          {/* Inclined plane */}
          <line
            x1="50"
            y1={ry - 70 * Math.sin(thRad)}
            x2="310"
            y2={ry + 90 * Math.sin(thRad)}
            stroke="var(--border-strong)"
            strokeWidth="4"
          />
          {/* Rolling circle */}
          <circle
            cx={rx}
            cy={ry - 26}
            r="32"
            fill="var(--phys-signal)"
            fillOpacity="0.2"
            stroke="var(--phys-signal)"
            strokeWidth="2.4"
          />
          {/* ICR bottom contact dot + velocity vectors (0 at bottom, v at CM, 2v at top) */}
          <circle cx={rx} cy={ry + 6} r="4.5" fill="var(--phys-shock)" />
          <line
            x1={rx}
            y1={ry - 26}
            x2={rx + 42}
            y2={ry - 26}
            stroke="var(--phys-theory)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-theory)"
          />
          <line
            x1={rx}
            y1={ry - 58}
            x2={rx + 84}
            y2={ry - 58}
            stroke="var(--phys-expansion)"
            strokeWidth="2.8"
            markerEnd="url(#arrow-expansion)"
          />
          <text
            x={rx + 46}
            y={ry - 22}
            fill="var(--phys-theory)"
            fontSize="10"
            fontFamily="monospace"
          >
            v_cm
          </text>
          <text
            x={rx + 88}
            y={ry - 54}
            fill="var(--phys-expansion)"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            v_top = 2v_cm
          </text>
          <text
            x={rx - 12}
            y={ry + 24}
            fill="var(--phys-shock)"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            ICR (v=0)
          </text>

          {/* Right side: 1D Direct Central Impact box */}
          <rect
            x="355"
            y="42"
            width="220"
            height="162"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="372"
            y="68"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Impact (m₁=m₂=4kg, v₁=6 m/s)
          </text>
          <text x="372" y="96" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            Restitution e : {params.restitutionE.toFixed(2)}
          </text>
          <text x="372" y="120" fill="var(--phys-theory)" fontSize="11" fontFamily="monospace">
            v₁′ after impact: {dyn.v1FinalMs.toFixed(2)} m/s
          </text>
          <text x="372" y="144" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
            v₂′ after impact: {dyn.v2FinalMs.toFixed(2)} m/s
          </text>
          <text
            x="372"
            y="170"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Energy Lost ΔKE: {dyn.deltaKeLossJ.toFixed(1)} J ({dyn.keLossPct.toFixed(0)}%)
          </text>
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        {
          label: 'Ramp Accel',
          symbol: 'a_cm',
          value: dyn.accelActualMs2.toFixed(2),
          unit: 'm/s²',
          tone: 'expansion',
        },
        {
          label: 'Min μ Required',
          symbol: 'μ_min',
          value: dyn.muMinRequired.toFixed(3),
          tone: dyn.rollsWithoutSlip ? 'theory' : 'shock',
        },
        {
          label: 'Impact KE Loss',
          symbol: 'ΔKE',
          value: `${dyn.keLossPct.toFixed(1)}%`,
          tone: 'critical',
        },
        {
          label: '5 m Speed',
          symbol: 'v_bot',
          value: dyn.vBottomAfter5mMs.toFixed(2),
          unit: 'm/s',
          tone: 'signal',
        },
      ]}
      intuition={
        <>
          <p>
            Every rolling wheel pivots instantaneously around its stationary bottom point{' '}
            <strong>(ICR: v = 0)</strong>—so the hub translates at v_cm = ωR while the top moves at{' '}
            <strong>2 v_cm</strong>! Putting mass farther from the hub (higher k = I/(mR²)) locks
            more gravitational energy into spin, slowing translational acceleration to{' '}
            <strong>a = g sinθ / (1 + k)</strong>.
          </p>
          <p>
            In collisions, momentum is <em>always</em> conserved regardless of e, while kinetic
            energy lost equals <strong>½ μ_reduced (1 − e²)(v₁ − v₂)²</strong>: hitting a stationary
            equal mass completely inelastically (e = 0) always wastes exactly{' '}
            <strong>50% of initial kinetic energy</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'Pure Rolling Acceleration & Restitution Energy Loss',
          symbolicLatex:
            'a = \\frac{g\\sin\\theta}{1 + I/(mR^2)}, \\qquad \\Delta KE = \\frac{1}{2}\\frac{m_1 m_2}{m_1 + m_2}(1 - e^2)(v_1 - v_2)^2',
          liveLatex: `a = ${dyn.accelActualMs2.toFixed(2)}\\text{ m/s}^2, \\quad \\Delta KE = ${dyn.deltaKeLossJ.toFixed(1)}\\text{ J}`,
        },
      ]}
      derivations={[
        {
          title: 'Minimum Friction Condition Without Slip',
          explanation:
            'Friction torque f R = I α requires f = (k/(1+k)) m g sinθ ≤ μ N = μ m g cosθ, giving μ_min = tanθ / (1 + 1/k).',
          latex: '\\mu_{\\min} = \\frac{\\tan\\theta}{1 + mR^2 / I}',
        },
      ]}
      assumptions={[
        {
          title: 'Rigid Bodies & Collinear Central Impact',
          detail: 'Neglects rolling resistance deformation and out-of-plane spin.',
          breaksWhen:
            'μ < μ_min triggers sliding kinetic friction (use μ_k instead of pure-rolling constraint).',
        },
      ]}
      applications={[
        {
          title: 'Flywheels, Brake Anti-Lock & Vehicle Crashes',
          domain: 'Dynamics & Crashworthiness',
          description:
            'Pure rolling friction does ZERO work and keeps tire grip; locking brakes loses steering control and reduces stopping margin.',
        },
      ]}
      questions={[
        {
          id: 'ri-q1',
          prompt:
            'GATE NAT: A solid sphere (I = 2/5 mR²), solid cylinder (1/2 mR²), and thin ring (mR²) roll without slipping down a 30° incline. Compute acceleration of the solid sphere in m/s² (g = 9.81 m/s²).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 3.5, tolerancePct: 2.0, unit: 'm/s²' },
          explanation:
            'a_sphere = g sin(30°) / (1 + 0.4) = (9.81 × 0.5) / 1.4 = 3.50 m/s² — faster than cylinder (3.27) and ring (2.45)!',
          scenarioLabel: 'Load Sphere on 30° Ramp',
          scenarioParams: { bodyType: 'sphere', inclineDeg: 30, muStatic: 0.4, restitutionE: 0.75 },
        },
      ]}
      references={[
        {
          citation: 'F. P. Beer, E. R. Johnston; J. L. Meriam, Engineering Mechanics: Dynamics',
          detail: 'Chapters 15–17: Instantaneous Center, Planar Rigid-Body Rolling, and Impact.',
        },
      ]}
      validationSummary="Verified ring/cylinder/sphere rolling hierarchy and restitution ΔKE conservation in Vitest."
    />
  );
}
