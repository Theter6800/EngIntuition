import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveLongitudinalStability } from '@/physics/flight/longitudinalDynamics';

interface LongParams extends Record<string, number | boolean | string> {
  xCgFrac: number;
  xNpFrac: number;
  u0Ms: number;
  tailDampingScale: number;
  elevatorPulseDeg: number;
  modeView: 'shortPeriod' | 'phugoid';
}

const SCHEMA: ParamSchema<LongParams> = {
  xCgFrac: { type: 'number', default: 0.25, min: 0.14, max: 0.46, step: 0.01 },
  xNpFrac: { type: 'number', default: 0.36, min: 0.26, max: 0.45, step: 0.01 },
  u0Ms: { type: 'number', default: 95, min: 40, max: 200, step: 5 },
  tailDampingScale: { type: 'number', default: 1.0, min: 0.4, max: 2.0, step: 0.1 },
  elevatorPulseDeg: { type: 'number', default: -5.0, min: -10, max: 10, step: 1 },
  modeView: { type: 'string', default: 'shortPeriod', options: ['shortPeriod', 'phugoid'] },
};

const PRESETS: ScenarioPreset<LongParams>[] = [
  {
    id: 'nominal-stable',
    label: 'Well-Damped Transport (SM = +11%)',
    params: { xCgFrac: 0.25, xNpFrac: 0.36, u0Ms: 95, tailDampingScale: 1.0, elevatorPulseDeg: -5 },
  },
  {
    id: 'aft-cg-unstable',
    label: 'Aft-CG Divergence (SM = −5%)',
    params: { xCgFrac: 0.41, xNpFrac: 0.36, u0Ms: 95, tailDampingScale: 1.0, elevatorPulseDeg: -2 },
  },
  {
    id: 'slow-phugoid',
    label: 'Slow Approach Phugoid (50 m/s)',
    params: {
      xCgFrac: 0.27,
      xNpFrac: 0.36,
      u0Ms: 50,
      tailDampingScale: 0.8,
      elevatorPulseDeg: -5,
      modeView: 'phugoid',
    },
  },
];

export function LongitudinalStabilityExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const dyn = useMemo(
    () =>
      solveLongitudinalStability(
        params.xCgFrac,
        params.xNpFrac,
        params.u0Ms,
        params.tailDampingScale,
        14,
        params.elevatorPulseDeg,
      ),
    [params.elevatorPulseDeg, params.tailDampingScale, params.u0Ms, params.xCgFrac, params.xNpFrac],
  );

  // Wing MAC bar from x=120 to x=480 (chord = 360 px)
  const chordStart = 120;
  const chordPx = 360;
  const cgX = chordStart + params.xCgFrac * chordPx;
  const npX = chordStart + params.xNpFrac * chordPx;

  const regime = !dyn.isStaticallyStable
    ? {
        label: `STATICALLY UNSTABLE: CG Aft of Neutral Point (SM = ${(dyn.staticMarginFrac * 100).toFixed(1)}%)`,
        tone: 'shock' as const,
      }
    : dyn.shortPeriodZeta < 0.35
      ? {
          label: `Lightly Damped Short Period (ζ_sp = ${dyn.shortPeriodZeta.toFixed(2)}, SM = +${(dyn.staticMarginFrac * 100).toFixed(1)}%)`,
          tone: 'critical' as const,
        }
      : {
          label: `Statically & Dynamically Stable (SM = +${(dyn.staticMarginFrac * 100).toFixed(1)}%, T_ph = ${dyn.phugoidPeriodS.toFixed(0)} s)`,
          tone: 'expansion' as const,
        };

  return (
    <ExplainerShell
      subjectId="flight-mechanics"
      subjectTitle="Flight Mechanics"
      title="Longitudinal Static Margin, Short-Period & Phugoid Modes"
      tagline="Move Center of Gravity relative to the Neutral Point to see why positive Static Margin restores pitch perturbations—and separates fast AoA modes from slow speed-altitude phugoid waves."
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
            label="Center of Gravity"
            symbol="x_cg / c̄"
            value={params.xCgFrac}
            min={0.14}
            max={0.46}
            step={0.01}
            precision={2}
            onChange={(v) => setParam('xCgFrac', v)}
          />
          <ParameterSlider
            label="Neutral Point"
            symbol="x_np / c̄"
            value={params.xNpFrac}
            min={0.26}
            max={0.45}
            step={0.01}
            precision={2}
            onChange={(v) => setParam('xNpFrac', v)}
          />
          <ParameterSlider
            label="Trim Airspeed"
            symbol="U₀"
            value={params.u0Ms}
            min={40}
            max={200}
            step={5}
            unit="m/s"
            onChange={(v) => setParam('u0Ms', v)}
          />
          <ParameterSlider
            label="Tail Pitch Damping"
            symbol="M_q scale"
            value={params.tailDampingScale}
            min={0.4}
            max={2.0}
            step={0.1}
            precision={1}
            onChange={(v) => setParam('tailDampingScale', v)}
          />
          <ParameterSlider
            label="Elevator Pulse"
            symbol="δ_e"
            value={params.elevatorPulseDeg}
            min={-10}
            max={10}
            step={1}
            unit="°"
            onChange={(v) => setParam('elevatorPulseDeg', v)}
          />
          <SegmentedControl
            label="Time-Scale Mode"
            value={params.modeView}
            options={[
              { value: 'shortPeriod', label: 'Short Period (0–6 s)' },
              { value: 'phugoid', label: 'Phugoid (0–80 s)' },
            ]}
            onChange={(v) => setParam('modeView', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 245" ariaLabel="CG vs Neutral Point pitch restoring lever arm">
          {/* Fuselage & Mean Aerodynamic Chord Beam */}
          <rect
            x="90"
            y="108"
            width="425"
            height="28"
            rx="14"
            fill="var(--bg-elevated)"
            stroke="var(--text-primary)"
            strokeWidth="2"
          />
          {/* Horizontal tail */}
          <polygon
            points="480,108 525,84 535,84 505,114"
            fill="var(--phys-signal)"
            fillOpacity="0.35"
            stroke="var(--phys-signal)"
            strokeWidth="1.6"
          />

          {/* CG Marker */}
          <circle
            cx={cgX}
            cy="122"
            r="9"
            fill="var(--phys-critical)"
            stroke="var(--bg-surface)"
            strokeWidth="2"
          />
          <line
            x1={cgX}
            y1="132"
            x2={cgX}
            y2="188"
            stroke="var(--phys-critical)"
            strokeWidth="2"
            markerEnd="url(#arrow-critical)"
          />
          <text
            x={cgX}
            y="204"
            textAnchor="middle"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            CG ({(params.xCgFrac * 100).toFixed(0)}% c̄)
          </text>

          {/* Neutral Point Marker & Aerodynamic Lift Increment ΔL */}
          <circle
            cx={npX}
            cy="122"
            r="8"
            fill="var(--phys-expansion)"
            stroke="var(--bg-surface)"
            strokeWidth="2"
          />
          <line
            x1={npX}
            y1="112"
            x2={npX}
            y2="54"
            stroke="var(--phys-expansion)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-expansion)"
          />
          <text
            x={npX}
            y="44"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            NP ({(params.xNpFrac * 100).toFixed(0)}% c̄) ΔL(+Δα)
          </text>

          {/* Static Margin lever arm bracket */}
          <line
            x1={cgX}
            y1="158"
            x2={npX}
            y2="158"
            stroke={dyn.isStaticallyStable ? 'var(--phys-expansion)' : 'var(--phys-shock)'}
            strokeWidth="3"
          />
          <text
            x={0.5 * (cgX + npX)}
            y="175"
            textAnchor="middle"
            fill={dyn.isStaticallyStable ? 'var(--phys-expansion)' : 'var(--phys-shock)'}
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            SM = {(dyn.staticMarginFrac * 100).toFixed(1)}% c̄ (
            {dyn.isStaticallyStable ? 'Restoring Nose-Down' : 'Divergent Nose-Up!'})
          </text>

          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Nose ← LE ─────────────────── Mean Chord c̄ ─────────────────── TE → Tail
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.modeView === 'shortPeriod' ? (
          <Plot2D
            title="Short-Period Mode (Fast 0–6 s Angle-of-Attack & Pitch-Rate Oscillation)"
            xLabel="Time t [s]"
            yLabel="Response [deg or deg/s]"
            series={[
              {
                id: 'dalpha',
                label: 'Δα [deg]',
                points: dyn.shortPeriodSamples.map((s) => ({ x: s.timeS, y: s.deltaAlphaDeg })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'q',
                label: 'Pitch Rate q [deg/s]',
                points: dyn.shortPeriodSamples.map((s) => ({ x: s.timeS, y: s.pitchRateDegS })),
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            xDomain={[0, 6]}
          />
        ) : (
          <Plot2D
            title="Phugoid Mode (Slow 0–80 s Airspeed ↔ Altitude Energy Exchange)"
            xLabel="Time t [s]"
            yLabel="Perturbation"
            series={[
              {
                id: 'du',
                label: 'Airspeed Δu [m/s]',
                points: dyn.phugoidSamples.map((s) => ({ x: s.timeS, y: s.deltaUMs })),
                color: 'var(--phys-expansion)',
              },
              {
                id: 'dh',
                label: 'Altitude Δh / 5 [m]',
                points: dyn.phugoidSamples.map((s) => ({ x: s.timeS, y: s.deltaAltM / 5 })),
                color: 'var(--phys-theory)',
                dashed: true,
              },
            ]}
            xDomain={[0, 80]}
          />
        )
      }
      telemetry={[
        {
          label: 'Static Margin',
          symbol: 'SM',
          value: `${(dyn.staticMarginFrac * 100).toFixed(1)}%`,
          tone: dyn.isStaticallyStable ? 'expansion' : 'shock',
        },
        {
          label: 'Short-Period ω_n',
          symbol: 'ω_sp',
          value: dyn.shortPeriodWnRadS.toFixed(2),
          unit: 'rad/s',
          tone: 'signal',
        },
        {
          label: 'Short-Period ζ',
          symbol: 'ζ_sp',
          value: dyn.shortPeriodZeta.toFixed(2),
          tone: dyn.shortPeriodZeta >= 0.35 ? 'theory' : 'critical',
        },
        {
          label: 'Phugoid Period',
          symbol: 'T_ph',
          value: dyn.phugoidPeriodS.toFixed(1),
          unit: 's',
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            The <strong>Neutral Point (x_np)</strong> is the aerodynamic center of the whole
            aircraft (wing + tail): any disturbance +Δα creates extra lift ΔL centered at x_np. If
            the CG lies ahead of x_np (<strong>positive Static Margin</strong>), that aft ΔL pushes
            the tail up and pitches the nose back down!
          </p>
          <p>
            Natural longitudinal dynamics split cleanly into two time scales: a fast{' '}
            <strong>Short-Period mode</strong> (~1–3 s, damped mainly by the horizontal tail) at
            nearly constant airspeed, followed by a slow, lightly damped{' '}
            <strong>Phugoid wave</strong> (30–80 s) trading airspeed for altitude like a sky-borne
            roller coaster.
          </p>
        </>
      }
      equations={[
        {
          title: 'Static Margin & Lanchester Phugoid Period',
          symbolicLatex:
            '\\text{SM} = \\frac{x_{np} - x_{cg}}{\\bar{c}}, \\qquad \\omega_{\\text{ph}} \\approx \\frac{\\sqrt{2}\\,g}{U_0}, \\qquad T_{\\text{ph}} = \\frac{2\\pi U_0}{\\sqrt{2}\\,g}',
          liveLatex: `\\text{SM} = ${(dyn.staticMarginFrac * 100).toFixed(1)}\\%, \\quad T_{\\text{ph}} = ${dyn.phugoidPeriodS.toFixed(1)}\\text{ s}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Cm,α = −CL,α · Static Margin',
          explanation:
            'Summing moments about CG for a lift perturbation ΔCL acting at x_np directly gives pitching moment slope Cm,α = −CL,α (x_np − x_cg)/c̄ < 0 whenever x_cg < x_np.',
          latex:
            'C_{m,\\alpha} = -C_{L,\\alpha}\\left(\\frac{x_{np} - x_{cg}}{\\bar{c}}\\right) < 0',
        },
      ]}
      assumptions={[
        {
          title: 'Linearized Small-Perturbation 4-State Dynamics',
          detail: 'Uses rigid-body longitudinal perturbations around steady wings-level trim U₀.',
          breaksWhen:
            'Relaxed-static-stability fighters (SM < 0) rely on digital fly-by-wire pitch control laws to stay flyable.',
        },
      ]}
      applications={[
        {
          title: 'Relaxed Static Stability (F-16) vs. Airliner Trim',
          domain: 'Flight Control & Handling Qualities',
          description:
            'Airliners keep SM ≈ +5% to +15% for natural stability; agile fighters use negative SM + high-bandwidth fly-by-wire to eliminate tail-down trim drag.',
        },
      ]}
      questions={[
        {
          id: 'ls-q1',
          prompt:
            'According to Lanchester’s approximation ω_ph ≈ √2·g / U₀, what happens to the Phugoid oscillation period when an aircraft doubles its cruise airspeed U₀?',
          options: [
            'The Phugoid period cuts in half',
            'The Phugoid period doubles',
            'The Phugoid disappears above 50 m/s',
            'Static Margin flips sign',
          ],
          correctIndex: 1,
          explanation:
            'Faster flight takes longer to exchange kinetic energy Δ(V²/2) for potential energy gΔh, making Phugoid period T_ph proportional to U₀.',
          scenarioLabel: 'Compare Slow Approach Phugoid',
          scenarioParams: {
            xCgFrac: 0.27,
            xNpFrac: 0.36,
            u0Ms: 50,
            tailDampingScale: 0.8,
            elevatorPulseDeg: -5,
            modeView: 'phugoid',
          },
        },
      ]}
      references={[
        {
          citation: 'Robert C. Nelson, Flight Stability and Automatic Control (2nd ed.)',
          detail: 'Chapters 2–4: Longitudinal Static Stability & Stick-Fixed Dynamic Modes.',
        },
      ]}
      validationSummary="Verified Static Margin restoring/divergent sign, Lanchester Phugoid period T_ph, and RK4 4-state trajectories in Vitest."
    />
  );
}
