import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveFeCarbonDiagram } from '@/physics/manufacturing/materialsAndCutting';

interface FeParams extends Record<string, number | boolean | string> {
  carbonPct: number;
  tempC: number;
}

const SCHEMA: ParamSchema<FeParams> = {
  carbonPct: { type: 'number', default: 0.4, min: 0.05, max: 4.3, step: 0.05 },
  tempC: { type: 'number', default: 650, min: 450, max: 1500, step: 25 },
};

const PRESETS: ScenarioPreset<FeParams>[] = [
  {
    id: 'hypoeutectoid-1040',
    label: '0.40% C Hypoeutectoid Steel (Proeutectoid α + Pearlite)',
    params: { carbonPct: 0.4, tempC: 650 },
  },
  {
    id: 'eutectoid-pearlite',
    label: '0.76% C Eutectoid (100% Lamellar Pearlite)',
    params: { carbonPct: 0.76, tempC: 650 },
  },
  {
    id: 'hypereutectoid-120',
    label: '1.20% C Hypereutectoid (Fe₃C Network + Pearlite)',
    params: { carbonPct: 1.2, tempC: 650 },
  },
  {
    id: 'eutectic-iron',
    label: '4.30% C Eutectic Cast Iron (1147°C)',
    params: { carbonPct: 4.3, tempC: 1125 },
  },
];

export function FeCarbonPhaseExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const fe = useMemo(
    () => solveFeCarbonDiagram(params.carbonPct, params.tempC),
    [params.carbonPct, params.tempC],
  );

  // Key Fe-C boundary lines for Plot2D
  const boundaryA3 = [
    { x: 0.02, y: 912 },
    { x: 0.76, y: 727 },
    { x: 2.11, y: 1147 },
  ];
  const boundarySolidus = [
    { x: 0.02, y: 1538 },
    { x: 2.11, y: 1147 },
    { x: 4.5, y: 1147 },
  ];
  const boundaryLiquidus = [
    { x: 0.02, y: 1538 },
    { x: 4.3, y: 1147 },
    { x: 4.5, y: 1200 },
  ];

  const regime = {
    label: `${fe.steelClass}: ${fe.regionLabel}`,
    tone:
      fe.liquidPct > 0
        ? ('shock' as const)
        : fe.austenitePct > 50
          ? ('critical' as const)
          : ('expansion' as const),
  };

  const p1 = Math.max(0, fe.proeutectoidPct);
  const p2 = Math.max(0, fe.pearlitePct);

  return (
    <ExplainerShell
      subjectId="manufacturing-materials"
      subjectTitle="Manufacturing & Engineering Materials"
      title="Iron–Carbon (Fe–Fe₃C) Phase Diagram & Lever Rule"
      tagline="Move carbon content and temperature across the Fe–Fe₃C diagram to compute Lever Rule phase percentages and room-temperature Ferrite/Pearlite/Cementite microstructures."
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
            label="Carbon Content"
            symbol="wt% C"
            value={params.carbonPct}
            min={0.05}
            max={4.3}
            step={0.05}
            unit="%"
            precision={2}
            onChange={(v) => setParam('carbonPct', v)}
          />
          <ParameterSlider
            label="Temperature"
            symbol="T"
            value={params.tempC}
            min={450}
            max={1500}
            step={25}
            unit="°C"
            onChange={(v) => setParam('tempC', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Lever Rule microstructure bar split for active alloy"
        >
          <text
            x="45"
            y="42"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Sub-727°C Microconstituents (Lever About 0.76% Eutectoid):
          </text>
          <rect
            x="45"
            y="56"
            width={p1 * 5.1}
            height="28"
            rx="4"
            fill="var(--phys-signal)"
            fillOpacity="0.82"
          />
          <rect
            x={45 + p1 * 5.1}
            y="56"
            width={p2 * 5.1}
            height="28"
            rx="4"
            fill="var(--phys-critical)"
            fillOpacity="0.82"
          />
          <text
            x="45"
            y="104"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            ■ Proeutectoid ({fe.proeutectoidPhase}): {fe.proeutectoidPct.toFixed(1)}%
          </text>
          <text
            x="345"
            y="104"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            ■ Pearlite (α+Fe₃C): {fe.pearlitePct.toFixed(1)}%
          </text>

          <rect
            x="45"
            y="130"
            width="510"
            height="72"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="64"
            y="156"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Phase Fractions @ {fe.tempC}°C:
          </text>
          <text x="64" y="182" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
            α-Ferrite: {fe.alphaFerritePct.toFixed(1)}% • γ-Austenite: {fe.austenitePct.toFixed(1)}%
            • Fe₃C: {fe.cementitePct.toFixed(1)}% • Liquid: {fe.liquidPct.toFixed(1)}%
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Simplified Fe–Fe₃C Equilibrium Phase Diagram (0.76% Eutectoid / 4.3% Eutectic)"
          xLabel="Carbon Weight Percent [wt% C]"
          yLabel="Temperature [°C]"
          series={[
            { id: 'liq', label: 'Liquidus', points: boundaryLiquidus, color: 'var(--phys-shock)' },
            {
              id: 'sol',
              label: 'Solidus / Eutectic 1147°C',
              points: boundarySolidus,
              color: 'var(--phys-critical)',
            },
            { id: 'a3', label: 'A₃ / A_cm Lines', points: boundaryA3, color: 'var(--phys-signal)' },
          ]}
          markers={[
            {
              x: params.carbonPct,
              y: params.tempC,
              label: `(${params.carbonPct.toFixed(2)}%, ${params.tempC}°C)`,
              color: 'var(--phys-expansion)',
            },
          ]}
          referenceLines={[
            { axis: 'y', value: 727, label: 'A₁ Eutectoid (727°C)', color: 'var(--phys-theory)' },
          ]}
          xDomain={[0, 4.5]}
        />
      }
      telemetry={[
        {
          label: 'α-Ferrite',
          symbol: 'W_α',
          value: `${fe.alphaFerritePct.toFixed(1)}%`,
          tone: 'signal',
        },
        {
          label: 'Pearlite',
          symbol: 'W_P',
          value: `${fe.pearlitePct.toFixed(1)}%`,
          tone: 'critical',
        },
        {
          label: 'Fe₃C Cementite',
          symbol: 'W_Fe3C',
          value: `${fe.cementitePct.toFixed(1)}%`,
          tone: 'shock',
        },
        {
          label: 'γ-Austenite',
          symbol: 'W_γ',
          value: `${fe.austenitePct.toFixed(1)}%`,
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            The <strong>Lever Rule</strong> puts the alloy composition C₀ as a fulcrum inside a
            horizontal tie-line spanning [C_left, C_right]: the fraction of the left phase equals
            the <strong>opposite right lever arm</strong> (C_right − C₀) / (C_right − C_left)!
          </p>
          <p>
            Just below 727°C, hypoeutectoid steel (C &lt; 0.76%) mixes soft ductile proeutectoid
            α-Ferrite with alternating lamellar <strong>Pearlite</strong>—hitting 100% Pearlite at
            0.76% C!
          </p>
        </>
      }
      equations={[
        {
          title: 'Lever Rule & Total Room-Temp Phase Fractions',
          symbolicLatex:
            'W_{\\text{pro-}\\alpha} = \\frac{0.76 - C_0}{0.76 - 0.022}, \\qquad W_{\\alpha,\\text{tot}} = \\frac{6.67 - C_0}{6.67 - 0.008}',
          liveLatex: `W_{\\text{pro}} = ${fe.proeutectoidPct.toFixed(1)}\\%, \\quad W_{\\text{pearlite}} = ${fe.pearlitePct.toFixed(1)}\\%`,
        },
      ]}
      derivations={[
        {
          title: 'Mass Conservation Origin of the Lever Rule',
          explanation:
            'Carbon mass balance W_L C_L + (1 − W_L) C_R = C₀ rearranges directly to W_L = (C_R − C₀) / (C_R − C_L).',
          latex: 'W_L C_L + (1 - W_L) C_R = C_0 \\implies W_L = \\frac{C_R - C_0}{C_R - C_L}',
        },
      ]}
      assumptions={[
        {
          title: 'Equilibrium Slow Cooling (Furnace Anneal)',
          detail: 'Uses thermodynamic equilibrium Fe–Fe₃C phase boundaries.',
          breaksWhen:
            'Rapid water/oil quenching bypasses diffusion, forming hard non-equilibrium Martensite (TTT diagram).',
        },
      ]}
      applications={[
        {
          title: 'Selecting 1020 Structural vs. 1080 Rail Steel',
          domain: 'Metallurgy & Heat Treatment',
          description:
            'Raising carbon increases hard Fe₃C fraction, trading ductility for tensile strength and wear resistance.',
        },
      ]}
      questions={[
        {
          id: 'fe-q1',
          prompt:
            'GATE NAT: Using C_eutectoid = 0.76% and C_max,α = 0.022%, compute total percent (%) of Pearlite just below 727°C in a 0.40 wt% C hypoeutectoid steel.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 51.2, tolerancePct: 2.0, unit: '%' },
          explanation: 'W_pearlite = (0.40 − 0.022) / (0.76 − 0.022) = 0.378 / 0.738 = 51.22%.',
          scenarioLabel: 'Load 0.40% C Steel',
          scenarioParams: { carbonPct: 0.4, tempC: 650 },
        },
      ]}
      references={[
        {
          citation: 'W. D. Callister, Materials Science and Engineering',
          detail: 'Chapter 9: The Iron–Iron Carbide Phase Diagram & Lever Rule.',
        },
      ]}
      validationSummary="Verified Lever Rule mass balance sum = 100% and eutectoid/hypoeutectoid endpoints in Vitest."
    />
  );
}
