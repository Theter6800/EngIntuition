import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { ambientPressureAtAltitudePa, solveRocketThrust } from '@/physics/propulsion/rocketThrust';

interface RocketParams extends Record<string, number | boolean | string> {
  pcMpa: number;
  tcK: number;
  expansionRatio: number;
  altitudeKm: number;
  throatAreaCm2: number;
  gamma: number;
}

const SCHEMA: ParamSchema<RocketParams> = {
  pcMpa: { type: 'number', default: 9.7, min: 1.0, max: 35.0, step: 0.2 },
  tcK: { type: 'number', default: 3400, min: 1200, max: 3800, step: 50 },
  expansionRatio: { type: 'number', default: 16, min: 2, max: 120, step: 1 },
  altitudeKm: { type: 'number', default: 0, min: 0, max: 100, step: 1 },
  throatAreaCm2: { type: 'number', default: 400, min: 20, max: 1500, step: 10 },
  gamma: { type: 'number', default: 1.24, min: 1.15, max: 1.35, step: 0.01 },
};

const PRESETS: ScenarioPreset<RocketParams>[] = [
  {
    id: 'merlin-sl',
    label: 'Merlin 1D (Sea Level)',
    params: {
      pcMpa: 9.7,
      tcK: 3400,
      expansionRatio: 16,
      altitudeKm: 0,
      throatAreaCm2: 400,
      gamma: 1.24,
    },
  },
  {
    id: 'merlin-vac',
    label: 'Merlin Vacuum (Space)',
    params: {
      pcMpa: 9.7,
      tcK: 3400,
      expansionRatio: 120,
      altitudeKm: 80,
      throatAreaCm2: 400,
      gamma: 1.24,
    },
  },
  {
    id: 'raptor',
    label: 'Raptor-Class (Pc = 30 MPa)',
    params: {
      pcMpa: 30,
      tcK: 3600,
      expansionRatio: 40,
      altitudeKm: 0,
      throatAreaCm2: 500,
      gamma: 1.22,
    },
  },
  {
    id: 'overexpanded',
    label: 'Overexpanded Bell at SL',
    params: {
      pcMpa: 6.0,
      tcK: 3300,
      expansionRatio: 60,
      altitudeKm: 0,
      throatAreaCm2: 400,
      gamma: 1.24,
    },
  },
];

const REGIME_TONE: Record<string, PhysicsTone> = {
  overexpanded: 'shock',
  matched: 'expansion',
  underexpanded: 'theory',
};

export function RocketThrustExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const pa = ambientPressureAtAltitudePa(params.altitudeKm);

  const rocket = useMemo(
    () =>
      solveRocketThrust({
        chamberPressurePa: params.pcMpa * 1e6,
        chamberTempK: params.tcK,
        throatAreaM2: params.throatAreaCm2 * 1e-4,
        expansionRatio: params.expansionRatio,
        ambientPressurePa: pa,
        gamma: params.gamma,
        R: 365,
      }),
    [pa, params.expansionRatio, params.gamma, params.pcMpa, params.tcK, params.throatAreaCm2],
  );

  const ispVsAltCurve = useMemo(() => {
    const pts = [];
    for (let h = 0; h <= 100; h += 2) {
      const pAmb = ambientPressureAtAltitudePa(h);
      const r = solveRocketThrust({
        chamberPressurePa: params.pcMpa * 1e6,
        chamberTempK: params.tcK,
        throatAreaM2: params.throatAreaCm2 * 1e-4,
        expansionRatio: params.expansionRatio,
        ambientPressurePa: pAmb,
        gamma: params.gamma,
        R: 365,
      });
      pts.push({ x: h, y: r.ispSeconds });
    }
    return pts;
  }, [params.expansionRatio, params.gamma, params.pcMpa, params.tcK, params.throatAreaCm2]);

  const exitHalfH = Math.min(72, 16 * Math.pow(params.expansionRatio, 0.36));
  const regimeLabel =
    rocket.expansionRegime === 'matched'
      ? 'Optimal Expansion (Pe ≈ Pa)'
      : rocket.expansionRegime === 'overexpanded'
        ? 'Overexpanded (Pe < Pa — Pressure Drag!)'
        : 'Underexpanded (Pe > Pa — Flaring Plume)';

  const momFrac = Math.min(1, rocket.momentumThrustN / Math.max(1, rocket.vacuumThrustN));
  const pressRatioSigned = rocket.pressureThrustN / Math.max(1, rocket.momentumThrustN);

  return (
    <ExplainerShell
      subjectId="rocket-propulsion"
      subjectTitle="Rocket Propulsion"
      title="Rocket Thrust & Specific Impulse"
      tagline="Decompose rocket thrust into momentum flux ṁVe and pressure force (Pe − Pa)Ae from sea level to vacuum."
      regime={{
        label: `${regimeLabel} • Isp = ${rocket.ispSeconds.toFixed(1)} s`,
        tone: REGIME_TONE[rocket.expansionRegime],
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Altitude"
            symbol="h"
            value={params.altitudeKm}
            min={0}
            max={100}
            step={1}
            unit="km"
            precision={0}
            description={`Ambient pressure Pa = ${(pa / 1000).toFixed(2)} kPa | Nozzle Pe = ${(rocket.exitPressurePa / 1000).toFixed(2)} kPa`}
            onChange={(v) => setParam('altitudeKm', v)}
          />
          <ParameterSlider
            label="Nozzle Expansion Ratio"
            symbol="ε = Ae/At"
            value={params.expansionRatio}
            min={2}
            max={120}
            step={1}
            precision={0}
            description={
              rocket.optimalExpansionRatio
                ? `Optimal ε for this altitude ≈ ${rocket.optimalExpansionRatio.toFixed(1)}`
                : 'In vacuum, higher ε always increases Isp (subject to nozzle mass).'
            }
            onChange={(v) => setParam('expansionRatio', v)}
          />
          <ParameterSlider
            label="Chamber Pressure"
            symbol="Pc"
            value={params.pcMpa}
            min={1.0}
            max={35.0}
            step={0.2}
            unit="MPa"
            precision={1}
            onChange={(v) => setParam('pcMpa', v)}
          />
          <ParameterSlider
            label="Chamber Temperature"
            symbol="Tc"
            value={params.tcK}
            min={1200}
            max={3800}
            step={50}
            unit="K"
            precision={0}
            onChange={(v) => setParam('tcK', v)}
          />
          <ParameterSlider
            label="Throat Area"
            symbol="At"
            value={params.throatAreaCm2}
            min={20}
            max={1500}
            step={10}
            unit="cm²"
            precision={0}
            onChange={(v) => setParam('throatAreaCm2', v)}
          />
          <ParameterSlider
            label="Exhaust Gamma"
            symbol="γ"
            value={params.gamma}
            min={1.15}
            max={1.35}
            step={0.01}
            onChange={(v) => setParam('gamma', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Rocket engine bell nozzle and thrust decomposition"
        >
          {/* Chamber & converging-diverging bell */}
          <path
            d={`M 85 74 L 175 74 Q 200 74 220 96 Q 270 ${112 - exitHalfH * 0.7} 360 ${112 - exitHalfH} L 360 ${112 + exitHalfH} Q 270 ${112 + exitHalfH * 0.7} 220 128 Q 200 150 175 150 L 85 150 Z`}
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
          />

          {/* Throat line */}
          <line x1="220" y1="96" x2="220" y2="128" stroke="var(--phys-shock)" strokeWidth="2.5" />

          {/* Exhaust plume */}
          {rocket.expansionRegime === 'overexpanded' && (
            <polygon
              points={`360,${112 - exitHalfH} 465,${112 - exitHalfH * 0.55} 565,${112 - exitHalfH * 0.85} 565,${112 + exitHalfH * 0.85} 465,${112 + exitHalfH * 0.55} 360,${112 + exitHalfH}`}
              fill="var(--phys-shock)"
              fillOpacity="0.2"
              stroke="var(--phys-shock)"
              strokeWidth="1.5"
            />
          )}
          {rocket.expansionRegime === 'matched' && (
            <polygon
              points={`360,${112 - exitHalfH} 565,${112 - exitHalfH} 565,${112 + exitHalfH} 360,${112 + exitHalfH}`}
              fill="var(--phys-expansion)"
              fillOpacity="0.18"
              stroke="var(--phys-expansion)"
              strokeDasharray="4 3"
              strokeWidth="1.5"
            />
          )}
          {rocket.expansionRegime === 'underexpanded' && (
            <polygon
              points={`360,${112 - exitHalfH} 565,${112 - Math.min(98, exitHalfH * 1.55)} 565,${112 + Math.min(98, exitHalfH * 1.55)} 360,${112 + exitHalfH}`}
              fill="var(--phys-theory)"
              fillOpacity="0.18"
              stroke="var(--phys-theory)"
              strokeDasharray="4 3"
              strokeWidth="1.5"
            />
          )}

          {/* Thrust vector arrows acting left on engine */}
          <line
            x1="210"
            y1="28"
            x2={210 - 60 - momFrac * 90}
            y2="28"
            stroke="var(--phys-signal)"
            strokeWidth="3"
            markerEnd="url(#arrow-signal)"
          />
          <text
            x="220"
            y="32"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Momentum Thrust ṁVe = {(rocket.momentumThrustN / 1000).toFixed(1)} kN
          </text>

          <line
            x1="210"
            y1="50"
            x2={210 - pressRatioSigned * 140}
            y2="50"
            stroke={rocket.pressureThrustN >= 0 ? 'var(--phys-expansion)' : 'var(--phys-critical)'}
            strokeWidth="3"
            markerEnd={
              rocket.pressureThrustN >= 0 ? 'url(#arrow-expansion)' : 'url(#arrow-critical)'
            }
          />
          <text
            x="220"
            y="54"
            fill={rocket.pressureThrustN >= 0 ? 'var(--phys-expansion)' : 'var(--phys-critical)'}
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Pressure Thrust (Pe − Pa)Ae = {(rocket.pressureThrustN / 1000).toFixed(1)} kN
          </text>

          <text
            x="102"
            y="108"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Pc = {params.pcMpa.toFixed(1)} MPa
          </text>
          <text x="102" y="124" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            Tc = {params.tcK} K
          </text>
          <text
            x="220"
            y="214"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontFamily="monospace"
          >
            Exit Mach M_e = {rocket.exitMach.toFixed(2)} | Ve = {rocket.exitVelocityMs.toFixed(0)}{' '}
            m/s
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Specific Impulse Isp vs. Altitude (0 – 100 km)"
          xLabel="Altitude h [km]"
          yLabel="Specific Impulse Isp [s]"
          series={[
            {
              id: 'isp',
              label: 'Isp(h)',
              points: ispVsAltCurve,
              color: 'var(--phys-signal)',
            },
          ]}
          referenceLines={[
            {
              axis: 'y',
              value: rocket.vacuumIspSeconds,
              label: `Vacuum Isp = ${rocket.vacuumIspSeconds.toFixed(1)} s`,
              color: 'var(--phys-expansion)',
            },
          ]}
          markers={[
            {
              x: params.altitudeKm,
              y: rocket.ispSeconds,
              label: `h=${params.altitudeKm}km (${rocket.ispSeconds.toFixed(1)}s)`,
              color: 'var(--phys-shock)',
            },
          ]}
          xDomain={[0, 100]}
        />
      }
      telemetry={[
        {
          label: 'Total Thrust',
          symbol: 'F',
          value: (rocket.totalThrustN / 1000).toFixed(1),
          unit: 'kN',
          tone: 'signal',
          sublabel: `Vac: ${(rocket.vacuumThrustN / 1000).toFixed(1)} kN`,
        },
        {
          label: 'Specific Impulse',
          symbol: 'Isp',
          value: rocket.ispSeconds.toFixed(1),
          unit: 's',
          tone: 'expansion',
          sublabel: `Vac: ${rocket.vacuumIspSeconds.toFixed(1)} s`,
        },
        {
          label: 'Thrust Coeff.',
          symbol: 'CF',
          value: rocket.thrustCoefficient.toFixed(3),
          tone: 'shock',
        },
        {
          label: 'Char. Velocity',
          symbol: 'c*',
          value: rocket.cStarMs.toFixed(0),
          unit: 'm/s',
          sublabel: `ṁ = ${rocket.massFlowKgS.toFixed(1)} kg/s`,
        },
      ]}
      intuition={
        <>
          <p>
            A rocket engine pushes off its own exhaust via two distinct terms: momentum reaction{' '}
            <strong>ṁVe</strong> and the net pressure imbalance across the exit plane{' '}
            <strong>(Pe − Pa)Ae</strong>.
          </p>
          <p>
            Inside the atmosphere, making the bell nozzle too wide (large ε) drops exit pressure Pe
            below ambient Pa, creating <strong>negative pressure thrust</strong>—ambient air pushes
            back into the nozzle lip! That is why booster engines use modest expansion ratios (ε ≈
            16–40) while vacuum upper stages use giant bells (ε &gt; 100).
          </p>
        </>
      }
      equations={[
        {
          title: 'General Rocket Thrust & Specific Impulse',
          symbolicLatex:
            'F = \\dot{m}V_e + (P_e - P_a)A_e, \\qquad I_{sp} = \\frac{F}{\\dot{m}g_0} = \\frac{c^* C_F}{g_0}',
          liveLatex: `F = ${(rocket.momentumThrustN / 1000).toFixed(1)} + (${(rocket.pressureThrustN / 1000).toFixed(1)}) = ${(rocket.totalThrustN / 1000).toFixed(1)}\\text{ kN}, \\quad I_{sp} = ${rocket.ispSeconds.toFixed(1)}\\text{ s}`,
        },
      ]}
      derivations={[
        {
          title: 'Control Volume Momentum Balance & Optimal Expansion',
          explanation:
            'Integrating momentum flux and surface pressure over a control volume surrounding the rocket gives F = ṁVe + (Pe − Pa)Ae. Taking dF/dAe = 0 at fixed Pc, Pa shows thrust peaks precisely when Pe = Pa.',
          latex: '\\frac{\\partial F}{\\partial A_e} = 0 \\iff P_e = P_a',
        },
      ]}
      assumptions={[
        {
          title: '1D Isentropic Frozen Composition Flow',
          detail:
            'Constant γ and R throughout nozzle expansion; ignores divergence loss (1+cos α)/2.',
          breaksWhen: 'Severe overexpansion (Pa/Pe > ~2.5) causes flow separation inside the bell.',
        },
      ]}
      applications={[
        {
          title: 'First-Stage vs. Vacuum Upper-Stage Bells',
          domain: 'Launch Vehicles',
          description:
            'SpaceX Falcon 9 uses the same Merlin turbopump core with ε = 16 at sea level (~282 s SL Isp) and ε = 165 in vacuum (~348 s vac Isp).',
        },
      ]}
      questions={[
        {
          id: 'rock-q1',
          prompt:
            'For a rocket engine with fixed chamber pressure Pc and ambient pressure Pa, what expansion ratio ε = Ae/At maximizes thrust coefficient CF?',
          options: [
            'Infinite expansion ratio (ε → ∞)',
            'The expansion ratio that produces Pe = Pa (optimal expansion)',
            'ε = 1.0 (converging-only nozzle)',
            'As small as possible',
          ],
          correctIndex: 1,
          explanation:
            'Expanding beyond Pe = Pa makes (Pe − Pa)Ae negative, costing more pressure drag than the tiny gain in exit velocity Ve.',
          scenarioLabel: 'Test Overexpanded SL',
          scenarioParams: { pcMpa: 6.0, expansionRatio: 60, altitudeKm: 0 },
        },
      ]}
      references={[
        {
          citation: 'George P. Sutton & Oscar Biblarz, Rocket Propulsion Elements (9th ed.)',
          detail: 'Chapter 3: Nozzle theory and thermodynamic relations (c*, CF, Isp).',
        },
      ]}
      validationSummary="Verified F = ṁVe + (Pe − Pa)Ae, F = ṁ Isp g₀, and peak CF at Pe = Pa in Vitest."
    />
  );
}
