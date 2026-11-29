import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveSteadyFlight } from '@/physics/flight/steadyPerformance';

interface SteadyFlightParams extends Record<string, number | boolean | string> {
  massKg: number;
  aspectRatio: number;
  altitudeKm: number;
  staticThrustKn: number;
  airspeedMs: number;
  plotMode: 'thrust' | 'power';
}

const SCHEMA: ParamSchema<SteadyFlightParams> = {
  massKg: { type: 'number', default: 12000, min: 4000, max: 24000, step: 1000 },
  aspectRatio: { type: 'number', default: 9.0, min: 4.5, max: 16.0, step: 0.5 },
  altitudeKm: { type: 'number', default: 3.0, min: 0, max: 10.5, step: 0.5 },
  staticThrustKn: { type: 'number', default: 34, min: 14, max: 65, step: 2 },
  airspeedMs: { type: 'number', default: 115, min: 45, max: 230, step: 5 },
  plotMode: { type: 'string', default: 'thrust', options: ['thrust', 'power'] },
};

const PRESETS: ScenarioPreset<SteadyFlightParams>[] = [
  {
    id: 'max-ld-cruise',
    label: 'Max Range / Best Glide (L/D_max)',
    params: {
      massKg: 12000,
      aspectRatio: 9.0,
      altitudeKm: 3.0,
      staticThrustKn: 34,
      airspeedMs: 120,
    },
  },
  {
    id: 'backside-approach',
    label: 'Slow Approach (Backside of Power Curve)',
    params: {
      massKg: 12000,
      aspectRatio: 9.0,
      altitudeKm: 0.0,
      staticThrustKn: 34,
      airspeedMs: 70,
    },
  },
  {
    id: 'high-altitude-jet',
    label: 'High Altitude Cruise (10 km)',
    params: {
      massKg: 14000,
      aspectRatio: 11.0,
      altitudeKm: 10.0,
      staticThrustKn: 38,
      airspeedMs: 185,
    },
  },
];

export function SteadyFlightExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const perf = useMemo(
    () =>
      solveSteadyFlight(
        params.massKg,
        32,
        params.aspectRatio,
        0.022,
        0.85,
        1.5,
        params.altitudeKm,
        params.staticThrustKn,
        params.airspeedMs,
      ),
    [
      params.airspeedMs,
      params.altitudeKm,
      params.aspectRatio,
      params.massKg,
      params.staticThrustKn,
    ],
  );

  // Aircraft force diagram scaled cleanly around center (300, 128)
  const fScale = 64 / Math.max(perf.weightN * 0.35, perf.thrustAvailN, perf.dragTotalN);
  const thrustLen = Math.min(135, Math.max(18, perf.thrustAvailN * fScale));
  const dragParasiteLen = Math.min(90, Math.max(8, perf.dragParasiteN * fScale));
  const dragInducedLen = Math.min(90, Math.max(8, perf.dragInducedN * fScale));
  const climbAngleDeg = Math.max(
    -18,
    Math.min(
      22,
      (Math.asin(
        Math.max(-0.35, Math.min(0.4, perf.rateOfClimbMs / Math.max(25, params.airspeedMs))),
      ) *
        180) /
        Math.PI,
    ),
  );

  const regime = perf.isStalled
    ? {
        label: `STALLED: V = ${params.airspeedMs} m/s < V_stall (${perf.vStallMs.toFixed(0)} m/s)`,
        tone: 'shock' as const,
      }
    : perf.isBacksideOfCurve
      ? {
          label: `Backside of Drag Curve (Slowing Increases Drag! L/D = ${perf.currentLOverD.toFixed(1)})`,
          tone: 'critical' as const,
        }
      : {
          label: `Front-Side Speed-Stable Flight (L/D = ${perf.currentLOverD.toFixed(1)} / max ${perf.maxLOverD.toFixed(1)})`,
          tone: perf.rateOfClimbMs >= 0 ? ('expansion' as const) : ('shock' as const),
        };

  return (
    <ExplainerShell
      subjectId="flight-mechanics"
      subjectTitle="Flight Mechanics"
      title="Steady Level Flight, Drag Polar & Power Curve"
      tagline="See why total drag splits into parasitic drag (∝ V²) and induced drag (∝ 1/V²)—creating an exact V_(L/D)max bucket and a speed-unstable backside."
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
            label="True Airspeed"
            symbol="V"
            value={params.airspeedMs}
            min={45}
            max={230}
            step={5}
            unit="m/s"
            onChange={(v) => setParam('airspeedMs', v)}
          />
          <ParameterSlider
            label="Aircraft Mass"
            symbol="m"
            value={params.massKg}
            min={4000}
            max={24000}
            step={1000}
            unit="kg"
            onChange={(v) => setParam('massKg', v)}
          />
          <ParameterSlider
            label="Wing Aspect Ratio"
            symbol="AR"
            value={params.aspectRatio}
            min={4.5}
            max={16}
            step={0.5}
            precision={1}
            onChange={(v) => setParam('aspectRatio', v)}
          />
          <ParameterSlider
            label="Altitude"
            symbol="h"
            value={params.altitudeKm}
            min={0}
            max={10.5}
            step={0.5}
            unit="km"
            precision={1}
            onChange={(v) => setParam('altitudeKm', v)}
          />
          <ParameterSlider
            label="Sea-Level Thrust Avail."
            symbol="T_0"
            value={params.staticThrustKn}
            min={14}
            max={65}
            step={2}
            unit="kN"
            onChange={(v) => setParam('staticThrustKn', v)}
          />
          <SegmentedControl
            label="Curve View"
            value={params.plotMode}
            options={[
              { value: 'thrust', label: 'Thrust Req. T_R(V)' },
              { value: 'power', label: 'Power Req. P_R(V)' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Aircraft 4-force balance and parasite vs induced drag"
        >
          {/* Horizon reference */}
          <line
            x1="40"
            y1="130"
            x2="560"
            y2="130"
            stroke="var(--border-subtle)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          <g transform={`rotate(${-climbAngleDeg} 300 130)`}>
            {/* Fuselage + wing */}
            <path
              d="M 248 130 L 336 123 L 352 130 L 334 136 L 246 135 L 234 114 L 244 114 L 254 128 Z"
              fill="var(--bg-elevated)"
              stroke="var(--text-primary)"
              strokeWidth="2"
            />
            {/* Lift vector */}
            <line
              x1="300"
              y1="126"
              x2="300"
              y2="46"
              stroke="var(--phys-expansion)"
              strokeWidth="2.6"
              markerEnd="url(#arrow-expansion)"
            />
            <text
              x="310"
              y="54"
              fill="var(--phys-expansion)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              L = {(perf.weightN / 1000).toFixed(1)} kN
            </text>

            {/* Thrust Available */}
            <line
              x1="348"
              y1="130"
              x2={348 + thrustLen}
              y2="130"
              stroke="var(--phys-signal)"
              strokeWidth="2.8"
              markerEnd="url(#arrow-signal)"
            />
            <text
              x={354 + thrustLen * 0.5}
              y="118"
              textAnchor="middle"
              fill="var(--phys-signal)"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
            >
              T_A = {(perf.thrustAvailN / 1000).toFixed(1)} kN
            </text>

            {/* Stacked Drag: Parasite + Induced */}
            <line
              x1="244"
              y1="130"
              x2={244 - dragParasiteLen}
              y2="130"
              stroke="var(--phys-critical)"
              strokeWidth="3"
            />
            <line
              x1={244 - dragParasiteLen}
              y1="130"
              x2={244 - dragParasiteLen - dragInducedLen}
              y2="130"
              stroke="var(--phys-shock)"
              strokeWidth="3"
              markerEnd="url(#arrow-shock)"
            />
            <text
              x={236 - 0.5 * (dragParasiteLen + dragInducedLen)}
              y="150"
              textAnchor="middle"
              fill="var(--phys-shock)"
              fontSize="10"
              fontFamily="monospace"
            >
              D = D₀ ({(perf.dragParasiteN / 1000).toFixed(1)}) + D_i (
              {(perf.dragInducedN / 1000).toFixed(1)}) kN
            </text>
          </g>

          {/* Weight stays vertical */}
          <line
            x1="300"
            y1="136"
            x2="300"
            y2="206"
            stroke="var(--text-muted)"
            strokeWidth="2.2"
            markerEnd="url(#arrow-shock)"
          />
          <text x="310" y="202" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            W = {(perf.weightN / 1000).toFixed(1)} kN
          </text>

          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            ρ({params.altitudeKm.toFixed(1)} km) = {perf.rhoKgM3.toFixed(3)} kg/m³ • V_stall ={' '}
            {perf.vStallMs.toFixed(0)} m/s • V_(L/D)max = {perf.vMaxLOverDMs.toFixed(0)} m/s
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'thrust' ? (
          <Plot2D
            title="Thrust Required T_R(V) = D₀(V) + D_i(V) vs. Thrust Available T_A"
            xLabel="True Airspeed V [m/s]"
            yLabel="Force [kN]"
            series={[
              {
                id: 'tr',
                label: 'Total Drag T_R = D₀ + D_i',
                points: perf.curve.map((p) => ({ x: p.airspeedMs, y: p.dragTotalN / 1000 })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'd0',
                label: 'Parasite Drag D₀ (∝ V²)',
                points: perf.curve.map((p) => ({ x: p.airspeedMs, y: p.dragParasiteN / 1000 })),
                color: 'var(--phys-critical)',
                dashed: true,
              },
              {
                id: 'di',
                label: 'Induced Drag D_i (∝ 1/V²)',
                points: perf.curve.map((p) => ({ x: p.airspeedMs, y: p.dragInducedN / 1000 })),
                color: 'var(--phys-shock)',
                dashed: true,
              },
              {
                id: 'ta',
                label: 'Thrust Available T_A',
                points: perf.curve.map((p) => ({ x: p.airspeedMs, y: p.thrustAvailN / 1000 })),
                color: 'var(--phys-expansion)',
              },
            ]}
            markers={[
              {
                x: params.airspeedMs,
                y: perf.dragTotalN / 1000,
                label: `T_R=${(perf.dragTotalN / 1000).toFixed(1)}kN`,
                color: 'var(--phys-signal)',
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: perf.vMaxLOverDMs,
                label: 'V_(L/D)max',
                color: 'var(--phys-theory)',
              },
            ]}
          />
        ) : (
          <Plot2D
            title="Power Required P_R(V) = T_R·V vs. Power Available P_A = T_A·V"
            xLabel="True Airspeed V [m/s]"
            yLabel="Power [MW]"
            series={[
              {
                id: 'pr',
                label: 'Power Required P_R [MW]',
                points: perf.curve.map((p) => ({ x: p.airspeedMs, y: p.powerReqKw / 1000 })),
                color: 'var(--phys-shock)',
              },
              {
                id: 'pa',
                label: 'Power Available P_A [MW]',
                points: perf.curve.map((p) => ({ x: p.airspeedMs, y: p.powerAvailKw / 1000 })),
                color: 'var(--phys-expansion)',
              },
            ]}
            markers={[
              {
                x: params.airspeedMs,
                y: perf.powerReqKw / 1000,
                label: `ROC=${perf.rateOfClimbMs.toFixed(1)} m/s`,
                color: 'var(--phys-signal)',
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: perf.vMinPowerMs,
                label: 'V_Pmin',
                color: 'var(--phys-critical)',
              },
            ]}
          />
        )
      }
      telemetry={[
        {
          label: 'Total Drag',
          symbol: 'T_R',
          value: (perf.dragTotalN / 1000).toFixed(2),
          unit: 'kN',
          tone: 'signal',
        },
        {
          label: 'Active L/D',
          symbol: 'L/D',
          value: perf.currentLOverD.toFixed(1),
          unit: `(max ${perf.maxLOverD.toFixed(1)})`,
          tone: 'expansion',
        },
        {
          label: 'Max L/D Speed',
          symbol: 'V*',
          value: perf.vMaxLOverDMs.toFixed(0),
          unit: 'm/s',
          tone: 'theory',
        },
        {
          label: 'Rate of Climb',
          symbol: 'ROC',
          value: perf.rateOfClimbMs.toFixed(1),
          unit: 'm/s',
          tone: perf.rateOfClimbMs >= 0 ? 'expansion' : 'shock',
        },
      ]}
      intuition={
        <>
          <p>
            Level flight requires Lift = Weight across all speeds. At high speeds, skin friction{' '}
            <strong>D₀ ∝ V²</strong> dominates; at slow speeds near stall, high angle of attack
            drives <strong>induced drag D_i ∝ 1/V²</strong> sky-high.
          </p>
          <p>
            The U-shaped sum hits its absolute minimum right where <strong>D₀ = D_i</strong>, giving
            the best glide and jet maximum-range speed <strong>V_(L/D)max</strong>. Flying slower
            than V_(L/D)max puts the pilot on the <strong>backside of the power curve</strong>:
            slowing down requires *more* thrust—causing uncontrolled sink unless thrust is added
            immediately!
          </p>
        </>
      }
      equations={[
        {
          title: 'Total Drag Polar & Excess-Power Climb Rate',
          symbolicLatex:
            'T_R = \\frac{1}{2}\\rho V^2 S C_{D,0} + \\frac{2W^2}{\\rho V^2 S \\pi e AR}, \\qquad \\text{ROC} = \\frac{(T_A - T_R)V}{W}',
          liveLatex: `T_R = ${(perf.dragParasiteN / 1000).toFixed(2)} + ${(perf.dragInducedN / 1000).toFixed(2)} = ${(perf.dragTotalN / 1000).toFixed(2)}\\text{ kN}`,
        },
      ]}
      derivations={[
        {
          title: 'Why V_Pmin = 3^(−1/4) V_(L/D)max ≈ 0.76 V_(L/D)max',
          explanation:
            'Multiplying drag by V turns terms into V³ and 1/V; differentiating P_R(V) shows minimum power occurs where D_i = 3 D₀ rather than D_i = D₀.',
          latex:
            '\\frac{d}{dV}(A V^3 + B V^{-1}) = 0 \\implies 3 A V^4 = B \\implies V_{P,\\min} = 3^{-1/4} V_{(L/D)\\max}',
        },
      ]}
      assumptions={[
        {
          title: 'Unaccelerated Shallow Climb & Symmetric Polar',
          detail: 'Uses parabolic drag polar CD = CD,0 + K CL² and ISA density ρ(h).',
          breaksWhen:
            'Above critical Mach, wave drag spikes sharply; near stall, separated flow breaks the parabolic polar.',
        },
      ]}
      applications={[
        {
          title: 'High-Altitude Jet Cruise Speed',
          domain: 'Transport Aviation',
          description:
            'Notice that raising altitude h shifts V_(L/D)max faster while T_R,min remains constant—letting airliners fly faster at higher altitude for the exact same aerodynamic drag.',
        },
      ]}
      questions={[
        {
          id: 'sf-q1',
          prompt:
            'At the exact speed V_(L/D)max (minimum Thrust Required), how do Parasite Drag D₀ and Induced Drag D_i compare?',
          options: [
            'D₀ equals D_i exactly (50% / 50% split)',
            'D_i is three times D₀',
            'D₀ is zero',
            'D_i equals Weight',
          ],
          correctIndex: 0,
          explanation:
            'Because D₀ ∝ V² and D_i ∝ 1/V², their sum A·V² + B/V² achieves its global minimum when A·V² = B/V², meaning D₀ = D_i.',
          scenarioLabel: 'Jump to Max Range (L/D_max)',
          scenarioParams: {
            massKg: 12000,
            aspectRatio: 9,
            altitudeKm: 3,
            staticThrustKn: 34,
            airspeedMs: 120,
          },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson Jr., Aircraft Performance and Design',
          detail:
            'Chapter 5: Elements of Airplane Performance (Thrust/Power Required & Excess Power).',
        },
      ]}
      validationSummary="Verified D₀ = D_i crossover at V_(L/D)max, 3^(−1/4) minimum-power scaling, and ISA density lapse in Vitest."
    />
  );
}
